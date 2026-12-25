import sqlite3
import unittest
from unittest.mock import patch

from flask import Flask
from werkzeug.security import check_password_hash

from config.db import DBConnection, _init_sqlite_tables
from routes.auth_routes import auth_bp
from routes.family_routes import family_bp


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
        self._add_user(3, "New invitee", "invitee@example.com", "Member", None)

        self.app = Flask(__name__)
        self.app.register_blueprint(family_bp)
        self.app.register_blueprint(auth_bp)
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
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _add_user(self, user_id, name, email, role, family_id):
        self.db.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, family_id, role)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (user_id, name, email, "unused", family_id, role),
        )

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(
            method=method,
            path=path,
            json=json,
            headers={"Authorization": "Bearer test-token"},
        )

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

    def test_join_requires_pending_invitation_for_authenticated_email(self):
        response = self.request_as(
            3,
            "POST",
            "/api/family/join",
            json={"invite_code": "FAM-SECURE"},
        )
        self.assertEqual(response.status_code, 404)
        self.assertIsNone(
            self.db.fetch_one("SELECT family_id FROM users WHERE id = %s", (3,))[
                "family_id"
            ]
        )

    def test_matching_pending_invitation_allows_join_without_returning_code(self):
        self.db.execute(
            """
            INSERT INTO family_invitations (family_id, email, invited_by, status)
            VALUES (%s, %s, %s, %s)
            """,
            (7, "invitee@example.com", 1, "pending"),
        )

        response = self.request_as(
            3,
            "POST",
            "/api/family/join",
            json={"invite_code": "FAM-SECURE", "relation": "Cousin"},
        )

        self.assertEqual(response.status_code, 200)
        family = response.get_json()["family"]
        self.assertIsNone(family["invite_code"])
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (3,))
        self.assertEqual(user["family_id"], 7)
        self.assertEqual(user["role"], "Member")
        invitation = self.db.fetch_one(
            "SELECT status FROM family_invitations WHERE family_id = %s",
            (7,),
        )
        self.assertEqual(invitation["status"], "accepted")

    def test_admin_can_invite_but_member_cannot(self):
        response = self.request_as(
            1,
            "POST",
            "/api/family/invite",
            json={"emails": ["new-invitee@example.com"]},
        )
        self.assertEqual(response.status_code, 200)
        invitation = self.db.fetch_one(
            "SELECT email, status FROM family_invitations WHERE family_id = %s",
            (7,),
        )
        self.assertEqual(
            invitation,
            {"email": "new-invitee@example.com", "status": "pending"},
        )
        self.assertIsNone(
            self.db.fetch_one(
                "SELECT id FROM users WHERE email = %s",
                ("new-invitee@example.com",),
            )
        )

        response = self.request_as(
            2,
            "POST",
            "/api/family/invite",
            json={"emails": ["another@example.com"]},
        )
        self.assertEqual(response.status_code, 403)

    def test_invited_user_registers_with_own_password_then_joins_family(self):
        self.request_as(
            1,
            "POST",
            "/api/family/invite",
            json={"emails": ["self-register@example.com"]},
        )
        signup = self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Self Registered",
                "email": "self-register@example.com",
                "password": "OwnPassword123",
                "confirm_password": "OwnPassword123",
            },
        )
        self.assertEqual(signup.status_code, 201)
        user_id = signup.get_json()["user"]["id"]
        self.active_user_id = user_id

        verification = self.client.post(
            "/api/auth/verify-email",
            json={"code": signup.get_json()["dev_verification_code"]},
            headers={"Authorization": "Bearer test-token"},
        )
        self.assertEqual(verification.status_code, 200)

        joined = self.request_as(
            user_id,
            "POST",
            "/api/family/join",
            json={"invite_code": "FAM-SECURE", "relation": "Cousin"},
        )
        self.assertEqual(joined.status_code, 200)
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        self.assertEqual(user["family_id"], 7)
        self.assertEqual(user["role"], "Member")
        self.assertTrue(check_password_hash(user["password_hash"], "OwnPassword123"))
        self.assertFalse(check_password_hash(user["password_hash"], "Family123"))

    def test_member_can_edit_own_profile_but_not_another_member_or_role(self):
        response = self.request_as(
            2,
            "PUT",
            "/api/family/members/2",
            json={"full_name": "Updated Member", "phone": "555-0101"},
        )
        self.assertEqual(response.status_code, 200)
        member = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        self.assertEqual(member["full_name"], "Updated Member")
        self.assertEqual(member["phone"], "555-0101")

        response = self.request_as(
            2,
            "PUT",
            "/api/family/members/1",
            json={"full_name": "Changed Admin"},
        )
        self.assertEqual(response.status_code, 403)

    def test_member_profile_changes_and_removals_stay_family_scoped(self):
        self._add_user(4, "Other Family Member", "other@example.com", "Member", 8)

        response = self.request_as(
            1,
            "PUT",
            "/api/family/members/4",
            json={"full_name": "Cross-family edit"},
        )
        self.assertEqual(response.status_code, 404)

        response = self.request_as(1, "DELETE", "/api/family/members/4")
        self.assertEqual(response.status_code, 404)
        other = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (4,))
        self.assertEqual(other["family_id"], 8)
        self.assertEqual(other["full_name"], "Other Family Member")

        response = self.request_as(
            2,
            "PUT",
            "/api/family/members/2",
            json={"role": "Family admin"},
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(
            self.db.fetch_one("SELECT role FROM users WHERE id = %s", (2,))["role"],
            "Member",
        )

        response = self.request_as(
            2,
            "DELETE",
            "/api/family/members/1",
        )
        self.assertEqual(response.status_code, 403)

    def test_admin_can_edit_and_remove_member_without_deleting_history(self):
        response = self.request_as(
            1,
            "PUT",
            "/api/family/members/2",
            json={
                "full_name": "Admin Updated Member",
                "phone": "555-0202",
                "role": "Member",
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("password_hash", response.get_json()["member"])
        self.assertEqual(response.get_json()["member"]["full_name"], "Admin Updated Member")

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
            INSERT INTO purchase_requests (
                family_id, item_name, requested_by, requested_by_name
            )
            VALUES (%s, %s, %s, %s)
            """,
            (7, "Historical purchase", 2, "Admin Updated Member"),
        )
        emergency_id = self.db.execute(
            """
            INSERT INTO emergency_profiles (
                family_id, user_id, member_name, blood_group,
                emergency_contact_name, emergency_contact_phone
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (7, 2, "Admin Updated Member", "O+", "Contact", "555-0303"),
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
        self.assertEqual(
            self.db.fetch_one("SELECT family_id FROM users WHERE id = %s", (1,))[
                "family_id"
            ],
            7,
        )

        self._add_user(4, "Second Admin", "second-admin@example.com", "Family admin", 7)
        response = self.request_as(1, "DELETE", "/api/family/members/1")
        self.assertEqual(response.status_code, 409)
        self.assertEqual(
            self.db.fetch_one("SELECT family_id FROM users WHERE id = %s", (1,))[
                "family_id"
            ],
            7,
        )

    def test_legacy_add_member_endpoint_is_removed(self):
        response = self.request_as(
            1,
            "POST",
            "/api/family/members",
            json={
                "full_name": "No Automatic Account",
                "email": "no-auto-account@example.com",
            },
        )
        self.assertEqual(response.status_code, 404)
        self.assertIsNone(
            self.db.fetch_one(
                "SELECT id FROM users WHERE email = %s",
                ("no-auto-account@example.com",),
            )
        )

    def test_member_already_in_family_cannot_join_another_family(self):
        self.db.execute(
            """
            INSERT INTO family_invitations (family_id, email, invited_by, status)
            VALUES (%s, %s, %s, %s)
            """,
            (7, "admin@example.com", 1, "pending"),
        )
        response = self.request_as(
            1,
            "POST",
            "/api/family/join",
            json={"invite_code": "FAM-SECURE"},
        )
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

    def test_login_does_not_disclose_member_invite_code(self):
        user = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (2,))
        with patch("routes.auth_routes.verify_credentials", return_value=user):
            response = self.client.post(
                "/api/auth/login",
                json={"email": "member@example.com", "password": "unused"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.get_json()["family"]["invite_code"])


if __name__ == "__main__":
    unittest.main()
