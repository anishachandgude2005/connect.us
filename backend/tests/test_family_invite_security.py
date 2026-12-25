import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask
from werkzeug.security import check_password_hash

from config.constants import MAX_VERIFICATION_ATTEMPTS
from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.auth_routes import auth_bp
from routes.family_routes import family_bp
from routes.profile_routes import profile_bp


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class FamilyInviteSecurityTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) "
            "VALUES (%s, %s, %s, %s)",
            (7, "Test Family", "FAM-SECURE", 1),
        )
        self._add_user(1, "Admin", "admin@example.com", "Family admin", 7)
        self._add_user(2, "Member", "member@example.com", "Member", 7)
        self._add_user(3, "New joiner", "joiner@example.com", "Member", None)

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(family_bp)
        self.app.register_blueprint(auth_bp)
        self.app.register_blueprint(profile_bp)
        self.client = self.app.test_client()
        self.active_user_id = 2
        self.patches = [
            patch(
                "config.auth_utils.verify_token",
                side_effect=lambda token: (
                    self.active_user_id if token == "test-token" else None
                ),
            ),
            patch("models.family_model.get_db", return_value=self.db),
            patch("models.user_model.get_db", return_value=self.db),
            # Keeps verification emails out of the test output.
            patch("routes.auth_routes.send_email", return_value=True),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _add_user(self, user_id, name, email, role, family_id, is_verified=True):
        self.db.execute(
            """
            INSERT INTO users (
                id, full_name, email, password_hash, family_id, role, is_verified
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (user_id, name, email, "unused", family_id, role, int(is_verified)),
        )

    def _family_id_of(self, user_id):
        return self.db.fetch_one("SELECT family_id FROM users WHERE id = %s", (user_id,))["family_id"]

    def _join(self, user_id, invite_code="FAM-SECURE", **extra):
        return self.request_as(
            user_id, "POST", "/api/family/join", json={"invite_code": invite_code, **extra}
        )

    def _signup(self, email):
        return self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Signup User",
                "email": email,
                "password": "OwnPassword123",
                "confirm_password": "OwnPassword123",
            },
        )

    def _stored_code(self, user_id):
        return self.db.fetch_one(
            "SELECT verification_code FROM users WHERE id = %s", (user_id,)
        )["verification_code"]

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(
            method=method,
            path=path,
            json=json,
            headers={"Authorization": "Bearer test-token"},
        )

    # --- Invite code disclosure -------------------------------------------------

    def test_member_responses_do_not_disclose_invite_code(self):
        family_response = self.request_as(2, "GET", "/api/family")
        self.assertEqual(family_response.status_code, 200)
        self.assertIsNone(family_response.get_json()["family"]["invite_code"])

        me_response = self.request_as(2, "GET", "/api/auth/me")
        self.assertEqual(me_response.status_code, 200)
        self.assertIsNone(me_response.get_json()["family"]["invite_code"])

    def test_admin_responses_retain_invite_code(self):
        family_response = self.request_as(1, "GET", "/api/family")
        self.assertEqual(
            family_response.get_json()["family"]["invite_code"], "FAM-SECURE"
        )

        me_response = self.request_as(1, "GET", "/api/auth/me")
        self.assertEqual(
            me_response.get_json()["family"]["invite_code"], "FAM-SECURE"
        )

    def test_family_overview_no_longer_returns_invitations(self):
        response = self.request_as(1, "GET", "/api/family")
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("invitations", response.get_json())

    def test_login_does_not_disclose_member_invite_code(self):
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        with patch("routes.auth_routes.verify_credentials", return_value=user):
            response = self.client.post(
                "/api/auth/login",
                json={"email": "member@example.com", "password": "unused"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.get_json()["family"]["invite_code"])

    # --- Joining with the invite code -------------------------------------------

    def test_valid_code_alone_joins_family_without_returning_code(self):
        response = self._join(3, "fam-secure", relation="Cousin")

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.get_json()["family"]["invite_code"])
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (3,))
        self.assertEqual(user["family_id"], 7)
        self.assertEqual(user["role"], "Member")
        self.assertEqual(user["relation"], "Cousin")

    def test_wrong_invite_code_is_refused_as_not_found(self):
        response = self._join(3, "FAM-WRONG1")
        self.assertEqual(response.status_code, 404)
        self.assertIn("invite code", response.get_json()["error"])
        self.assertIsNone(self._family_id_of(3))

    def test_unverified_account_cannot_join_with_a_valid_code(self):
        self._add_user(4, "Unverified", "unverified@example.com", "Member", None, is_verified=False)

        response = self._join(4)

        self.assertEqual(response.status_code, 403)
        self.assertIn("Verify your email", response.get_json()["error"])
        self.assertIsNone(self._family_id_of(4))

    def test_member_already_in_family_cannot_join_another_family(self):
        response = self._join(1)
        self.assertEqual(response.status_code, 409)

    def test_existing_member_cannot_create_new_family_to_promote_role(self):
        response = self.request_as(
            2,
            "POST",
            "/api/family/create",
            json={"name": "Unauthorized Family"},
        )
        self.assertEqual(response.status_code, 409)
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        self.assertEqual(user["family_id"], 7)
        self.assertEqual(user["role"], "Member")
        self.assertEqual(
            self.db.fetch_one("SELECT COUNT(*) AS count FROM families")["count"],
            1,
        )

    def test_create_family_requires_a_name_and_makes_creator_admin(self):
        missing = self.request_as(3, "POST", "/api/family/create", json={"name": "  "})
        self.assertEqual(missing.status_code, 400)

        created = self.request_as(3, "POST", "/api/family/create", json={"name": "New Family"})
        self.assertEqual(created.status_code, 201)
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (3,))
        self.assertEqual(user["family_id"], created.get_json()["family"]["id"])
        self.assertEqual(user["role"], "Family admin")

    def test_email_invite_endpoint_is_removed(self):
        response = self.request_as(
            1, "POST", "/api/family/invite", json={"emails": ["new@example.com"]}
        )
        self.assertEqual(response.status_code, 404)

    def test_new_user_registers_verifies_then_joins_with_code(self):
        signup = self._signup("self-register@example.com")
        self.assertEqual(signup.status_code, 201)
        user_id = signup.get_json()["user"]["id"]

        # The code reaches the user out of band, never in the API response.
        verification = self.request_as(
            user_id, "POST", "/api/auth/verify-email", json={"code": self._stored_code(user_id)}
        )
        self.assertEqual(verification.status_code, 200)

        joined = self._join(user_id, relation="Cousin")
        self.assertEqual(joined.status_code, 200)
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        self.assertEqual(user["family_id"], 7)
        self.assertEqual(user["role"], "Member")
        self.assertTrue(check_password_hash(user["password_hash"], "OwnPassword123"))

    # --- Members ------------------------------------------------------------------

    def test_members_list_paginates_searches_and_filters_by_role(self):
        self._add_user(4, "Second Admin", "second@example.com", "Family admin", 7)
        self._add_user(5, "Other Family", "other@example.com", "Member", 8)

        page = self.request_as(2, "GET", "/api/family/members?page=1&page_size=2")
        self.assertEqual(page.status_code, 200)
        body = page.get_json()
        self.assertEqual([m["full_name"] for m in body["members"]], ["Admin", "Member"])
        self.assertEqual(body["pagination"], {"page": 1, "page_size": 2, "total": 3, "total_pages": 2})

        search = self.request_as(2, "GET", "/api/family/members?page=1&search=SECOND")
        self.assertEqual([m["id"] for m in search.get_json()["members"]], [4])

        admins = self.request_as(2, "GET", "/api/family/members?page=1&role=Family%20admin")
        self.assertEqual({m["id"] for m in admins.get_json()["members"]}, {1, 4})

        unpaged = self.request_as(2, "GET", "/api/family/members")
        self.assertIsNone(unpaged.get_json()["pagination"])
        self.assertNotIn(5, [m["id"] for m in unpaged.get_json()["members"]])

    def test_members_list_rejects_bad_parameters(self):
        for query in ("page=0", "page=abc", "page_size=1000", "sort=password_hash", "role=Owner"):
            with self.subTest(query=query):
                response = self.request_as(2, "GET", f"/api/family/members?{query}")
                self.assertEqual(response.status_code, 400)

    def test_members_search_treats_like_wildcards_literally(self):
        response = self.request_as(2, "GET", "/api/family/members?search=%25")
        self.assertEqual(response.get_json()["members"], [])

    def test_member_edits_go_through_profile_not_member_route(self):
        response = self.request_as(2, "PUT", "/api/family/members/2", json={"role": "Member"})
        self.assertEqual(response.status_code, 403)

        response = self.request_as(
            2,
            "PUT",
            "/api/profile",
            json={"full_name": "Updated Member", "phone": "+91 98765 43210", "date_of_birth": "1990-05-04"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["user"]["full_name"], "Updated Member")
        member = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        self.assertEqual(member["phone"], "+91 98765 43210")
        self.assertEqual(member["date_of_birth"], "1990-05-04")

    def test_profile_update_rejects_invalid_input_with_400(self):
        tomorrow = (date.today() + timedelta(days=1)).isoformat()
        cases = (
            {"full_name": ""},
            {"full_name": 42},
            {"full_name": "Name", "phone": "call me"},
            {"full_name": "Name", "date_of_birth": tomorrow},
            {"full_name": "Name", "date_of_birth": "04/05/1990"},
            {"full_name": "x" * 121},
        )
        for payload in cases:
            with self.subTest(payload=payload):
                response = self.request_as(2, "PUT", "/api/profile", json=payload)
                self.assertEqual(response.status_code, 400)
                self.assertIn("error", response.get_json())

    def test_member_changes_and_removals_stay_family_scoped(self):
        self._add_user(4, "Other Family Member", "other@example.com", "Member", 8)

        response = self.request_as(1, "PUT", "/api/family/members/4", json={"role": "Member"})
        self.assertEqual(response.status_code, 404)

        response = self.request_as(1, "DELETE", "/api/family/members/4")
        self.assertEqual(response.status_code, 404)
        other = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (4,))
        self.assertEqual(other["family_id"], 8)

        response = self.request_as(2, "PUT", "/api/family/members/2", json={"role": "Family admin"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(
            self.db.fetch_one("SELECT role FROM users WHERE id = %s", (2,))["role"],
            "Member",
        )

        response = self.request_as(2, "DELETE", "/api/family/members/1")
        self.assertEqual(response.status_code, 403)

    def test_admin_cannot_change_their_own_role(self):
        response = self.request_as(1, "PUT", "/api/family/members/1", json={"role": "Member"})
        self.assertEqual(response.status_code, 403)

        response = self.request_as(
            1, "PUT", "/api/family/members/1", json={"role": "Family admin", "relation": "Father"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["member"]["relation"], "Father")

    def test_admin_can_edit_and_remove_member_without_deleting_history(self):
        response = self.request_as(
            1,
            "PUT",
            "/api/family/members/2",
            json={"role": "Member", "relation": "Son"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password_hash", response.get_json()["member"])
        self.assertEqual(response.get_json()["member"]["relation"], "Son")

        task_id = self.db.execute(
            "INSERT INTO tasks (family_id, title, created_by, assigned_to) "
            "VALUES (%s, %s, %s, %s)",
            (7, "Historical task", 1, 2),
        )
        document_id = self.db.execute(
            "INSERT INTO documents (family_id, title, created_by) VALUES (%s, %s, %s)",
            (7, "Historical document", 1),
        )
        purchase_id = self.db.execute(
            """
            INSERT INTO purchase_requests (family_id, item_name, requested_by)
            VALUES (%s, %s, %s)
            """,
            (7, "Historical purchase", 2),
        )
        emergency_id = self.db.execute(
            "INSERT INTO emergency_profiles (user_id, blood_group) VALUES (%s, %s)",
            (2, "O+"),
        )

        response = self.request_as(1, "DELETE", "/api/family/members/2")

        self.assertEqual(response.status_code, 200)
        removed = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        self.assertIsNotNone(removed)
        self.assertIsNone(removed["family_id"])
        self.assertEqual(removed["role"], "Member")
        self.assertIsNotNone(self.db.fetch_one("SELECT id FROM tasks WHERE id = %s", (task_id,)))
        self.assertIsNotNone(self.db.fetch_one("SELECT id FROM documents WHERE id = %s", (document_id,)))
        self.assertIsNotNone(
            self.db.fetch_one("SELECT id FROM purchase_requests WHERE id = %s", (purchase_id,))
        )
        self.assertIsNotNone(
            self.db.fetch_one("SELECT id FROM emergency_profiles WHERE id = %s", (emergency_id,))
        )

    def test_admin_cannot_remove_the_last_admin_or_their_own_account(self):
        response = self.request_as(1, "DELETE", "/api/family/members/1")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(self._family_id_of(1), 7)

        self._add_user(4, "Second Admin", "second-admin@example.com", "Family admin", 7)
        response = self.request_as(1, "DELETE", "/api/family/members/1")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(self._family_id_of(1), 7)

    # The old add-member endpoint let any member create verified accounts with a shared default password
    # and pulled existing accounts into the family. Its replacement must do neither.
    def test_only_admins_can_add_members(self):
        response = self.request_as(
            2,
            "POST",
            "/api/family/members",
            json={"full_name": "No Automatic Account", "email": "no-auto-account@example.com"},
        )
        self.assertEqual(response.status_code, 403)
        self.assertIsNone(
            self.db.fetch_one(
                "SELECT id FROM users WHERE email = %s",
                ("no-auto-account@example.com",),
            )
        )

    def test_adding_an_existing_account_does_not_take_it_over(self):
        response = self.request_as(
            1,
            "POST",
            "/api/family/members",
            json={"full_name": "Renamed", "email": "JOINER@example.com"},
        )
        self.assertEqual(response.status_code, 409)
        joiner = self.db.fetch_one("SELECT full_name, family_id FROM users WHERE id = %s", (3,))
        self.assertEqual(joiner["full_name"], "New joiner")
        self.assertIsNone(joiner["family_id"])

    # --- Verification and account status ---------------------------------------

    def test_verified_account_cannot_change_email(self):
        response = self.request_as(2, "POST", "/api/auth/change-email", json={"email": "new@example.com"})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(
            self.db.fetch_one("SELECT email FROM users WHERE id = %s", (2,))["email"],
            "member@example.com",
        )

    def test_unverified_account_can_correct_its_email_and_gets_a_new_code(self):
        signup = self._signup("typo@exmaple.com")
        user_id = signup.get_json()["user"]["id"]
        first_code = self._stored_code(user_id)

        with patch("routes.auth_routes.EXPOSE_DEV_VERIFICATION_CODE", False):
            changed = self.request_as(user_id, "POST", "/api/auth/change-email", json={"email": "typo@example.com"})
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(changed.get_json()["user"]["email"], "typo@example.com")
        self.assertFalse(changed.get_json()["user"]["is_verified"])
        self.assertNotIn("dev_verification_code", changed.get_json())
        self.assertNotEqual(self._stored_code(user_id), first_code)

    def test_wrong_codes_lock_verification_until_a_new_code_is_sent(self):
        user_id = self._signup("attempts@example.com").get_json()["user"]["id"]
        code = self._stored_code(user_id)
        wrong_code = "000000" if code != "000000" else "111111"

        for _ in range(MAX_VERIFICATION_ATTEMPTS):
            response = self.request_as(user_id, "POST", "/api/auth/verify-email", json={"code": wrong_code})
            self.assertEqual(response.status_code, 400)

        locked = self.request_as(user_id, "POST", "/api/auth/verify-email", json={"code": code})
        self.assertEqual(locked.status_code, 400)
        self.assertIn("Too many", locked.get_json()["error"])

        with patch("models.user_model.RESEND_COOLDOWN_SECONDS", 0):
            self.assertEqual(self.request_as(user_id, "POST", "/api/auth/resend-code").status_code, 200)
        verified = self.request_as(
            user_id, "POST", "/api/auth/verify-email", json={"code": self._stored_code(user_id)}
        )
        self.assertEqual(verified.status_code, 200)

    def test_resending_a_code_is_rate_limited(self):
        user_id = self._signup("cooldown@example.com").get_json()["user"]["id"]

        response = self.request_as(user_id, "POST", "/api/auth/resend-code")

        self.assertEqual(response.status_code, 429)
        self.assertGreater(response.get_json()["retry_after"], 0)

    def test_inactive_account_cannot_log_in_or_keep_using_its_session(self):
        self.db.execute("UPDATE users SET account_status = 'suspended' WHERE id = %s", (2,))

        self.assertEqual(self.request_as(2, "GET", "/api/auth/me").status_code, 403)

        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        with patch("routes.auth_routes.verify_credentials", return_value=user):
            response = self.client.post(
                "/api/auth/login",
                json={"email": "member@example.com", "password": "unused"},
            )
        self.assertEqual(response.status_code, 403)
        self.assertNotIn("token", response.get_json())

    def test_verification_code_is_not_returned_to_the_caller_by_default(self):
        with patch("routes.auth_routes.EXPOSE_DEV_VERIFICATION_CODE", False), patch(
            "models.user_model.RESEND_COOLDOWN_SECONDS", 0
        ):
            signup = self._signup("no-leak@example.com")
            self.active_user_id = signup.get_json()["user"]["id"]
            responses = {
                "signup": signup,
                "resend-code": self.client.post(
                    "/api/auth/resend-code",
                    headers={"Authorization": "Bearer test-token"},
                ),
                "change-email": self.client.post(
                    "/api/auth/change-email",
                    json={"email": "no-leak-2@example.com"},
                    headers={"Authorization": "Bearer test-token"},
                ),
                "login": self.client.post(
                    "/api/auth/login",
                    json={
                        "email": "no-leak-2@example.com",
                        "password": "OwnPassword123",
                    },
                ),
            }

        for route, response in responses.items():
            with self.subTest(route=route):
                self.assertLess(response.status_code, 300)
                self.assertNotIn("dev_verification_code", response.get_json())

    def test_verification_code_is_returned_when_local_dev_flag_is_enabled(self):
        with patch("routes.auth_routes.EXPOSE_DEV_VERIFICATION_CODE", True):
            signup = self._signup("local-dev@example.com")

        stored = self.db.fetch_one(
            "SELECT verification_code FROM users WHERE email = %s",
            ("local-dev@example.com",),
        )
        self.assertEqual(
            signup.get_json()["dev_verification_code"], stored["verification_code"]
        )

    def test_verification_code_is_emailed(self):
        with patch("routes.auth_routes.send_email") as send_email:
            self._signup("emailed@example.com")

        stored = self.db.fetch_one(
            "SELECT verification_code FROM users WHERE email = %s",
            ("emailed@example.com",),
        )
        to_address, _subject, body = send_email.call_args.args
        self.assertEqual(to_address, "emailed@example.com")
        self.assertIn(stored["verification_code"], body)

    def test_malformed_json_body_is_a_400_not_a_500(self):
        response = self.request_as(2, "PUT", "/api/profile", json=["not", "an", "object"])
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
