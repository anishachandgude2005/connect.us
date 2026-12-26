import os
import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from config.validation import ValidationError
from models.document_model import create_document, update_document
from models.task_model import create_task, update_task
from routes.auth_routes import auth_bp
from routes.family_routes import family_bp

ADMIN, MEMBER, CREATOR, OTHER_FAMILY_ADMIN = 1, 2, 3, 9
FAMILY, OTHER_FAMILY = 7, 8
STRONG_PASSWORD = "NewPassword123"


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class MemberAccountTests(unittest.TestCase):
    """Admins add members who set their own password from an emailed link; creators and admins delete a family."""

    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) VALUES (%s, %s, %s, %s), (%s, %s, %s, %s)",
            (FAMILY, "Sharma Household", "FAM-ONE", CREATOR, OTHER_FAMILY, "Other Family", "FAM-TWO", OTHER_FAMILY_ADMIN),
        )
        self._add_user(ADMIN, "Asha Admin", "admin@example.com", "Family admin", FAMILY)
        self._add_user(MEMBER, "Meera Member", "member@example.com", "Member", FAMILY)
        # Created the family, later handed the admin role to someone else.
        self._add_user(CREATOR, "Chris Creator", "creator@example.com", "Member", FAMILY)
        self._add_user(OTHER_FAMILY_ADMIN, "Olga Other", "other@example.com", "Family admin", OTHER_FAMILY)

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(family_bp)
        self.app.register_blueprint(auth_bp)
        self.client = self.app.test_client()
        self.active_user_id = ADMIN
        self.sent_emails = []
        self.patches = [
            patch(
                "config.auth_utils.verify_token",
                side_effect=lambda token: self.active_user_id if token == "test-token" else None,
            ),
            patch("models.family_model.get_db", return_value=self.db),
            patch("models.user_model.get_db", return_value=self.db),
            patch("models.task_model.get_db", return_value=self.db),
            patch("models.document_model.get_db", return_value=self.db),
            patch("routes.family_routes.send_email", side_effect=self._capture_email),
            patch("routes.auth_routes.send_email", side_effect=self._capture_email),
            patch.dict(os.environ, {"APP_URL": "https://app.example"}),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _capture_email(self, to_address, subject, body):
        self.sent_emails.append({"to": to_address, "subject": subject, "body": body})
        return True

    def _add_user(self, user_id, name, email, role, family_id):
        self.db.execute(
            "INSERT INTO users (id, full_name, email, password_hash, family_id, role, is_verified) "
            "VALUES (%s, %s, %s, %s, %s, %s, 1)",
            (user_id, name, email, "unused", family_id, role),
        )

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(method=method, path=path, json=json, headers={"Authorization": "Bearer test-token"})

    def _add_member(self, email="ravi@example.com", **extra):
        return self.request_as(
            ADMIN, "POST", "/api/family/members", json={"full_name": "Ravi Sharma", "email": email, **extra}
        )

    def _emailed_token(self):
        body = next(email["body"] for email in reversed(self.sent_emails) if "/set-password?token=" in email["body"])
        return body.split("/set-password?token=")[1].split()[0]

    def _emailed_code(self):
        body = self.sent_emails[-1]["body"]
        marker = "code: " if "code: " in body else "code is "
        return body.split(marker)[1][:6]

    def _verify_email(self, token=None):
        token = token or self._emailed_token()
        code = self._user("ravi@example.com")["verification_code"]
        return self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": code})

    def _user(self, email):
        return self.db.fetch_one("SELECT * FROM users WHERE email = %s", (email,))

    # --- Adding a member -----------------------------------------------------------

    def test_admin_adds_member_who_cannot_sign_in_until_they_set_a_password(self):
        response = self._add_member(relation="Son", role="Member")

        self.assertEqual(response.status_code, 201)
        body = response.get_json()
        self.assertEqual(body["member"]["account_status"], "invited")
        self.assertTrue(body["email_sent"])
        self.assertNotIn("dev_setup_path", body)
        ravi = self._user("ravi@example.com")
        self.assertEqual((ravi["family_id"], ravi["role"], ravi["relation"]), (FAMILY, "Member", "Son"))
        self.assertEqual(ravi["is_verified"], 0)

        email = self.sent_emails[-1]
        self.assertEqual(email["to"], "ravi@example.com")
        self.assertIn("Asha Admin added you to Sharma Household", email["subject"])
        # Without SMTP the mailer prints this email to the console, so it carries everything the person needs.
        for detail in ("Name: Ravi Sharma", "Email: ravi@example.com", "Family: Sharma Household", "Role: Member",
                       "Relation: Son"):
            self.assertIn(detail, email["body"])
        self.assertEqual(self._emailed_code(), ravi["verification_code"])
        self.assertIn("https://app.example/set-password?token=", email["body"])
        # Only a hash of the link's token is stored.
        token = self._emailed_token()
        stored = self.db.fetch_one("SELECT token_hash FROM account_setup_tokens WHERE user_id = %s", (ravi["id"],))
        self.assertNotEqual(stored["token_hash"], token)

        for password in ("Family123", "unused", ""):
            login = self.client.post("/api/auth/login", json={"email": "ravi@example.com", "password": password})
            self.assertIn(login.status_code, (400, 401))

    def test_local_development_returns_the_set_password_path(self):
        with patch("routes.family_routes.EXPOSE_DEV_VERIFICATION_CODE", True):
            body = self._add_member().get_json()
        self.assertEqual(body["dev_setup_path"], f"/set-password?token={self._emailed_token()}")

    def test_add_member_validates_its_input(self):
        self.assertEqual(self._add_member(email="not-an-email").status_code, 400)
        self.assertEqual(self._add_member(role="Owner").status_code, 400)
        self.assertEqual(
            self.request_as(ADMIN, "POST", "/api/family/members", json={"email": "x@example.com"}).status_code, 400
        )
        self.assertEqual(len(self.sent_emails), 0)

    def test_an_email_already_in_use_is_refused(self):
        self.assertEqual(self._add_member(email="OTHER@example.com").status_code, 409)
        self.assertEqual(self._user("other@example.com")["family_id"], OTHER_FAMILY)

    def test_invited_person_is_sent_to_their_link_if_they_try_to_sign_up(self):
        self._add_member()
        response = self.client.post(
            "/api/auth/signup",
            json={
                "full_name": "Ravi",
                "email": "ravi@example.com",
                "password": STRONG_PASSWORD,
                "confirm_password": STRONG_PASSWORD,
            },
        )
        self.assertEqual(response.status_code, 409)
        self.assertIn("invitation email", response.get_json()["error"])

    # --- Setting the password from the link ---------------------------------------

    def test_link_shows_who_it_is_for(self):
        self._add_member()
        response = self.client.post("/api/auth/account-setup/details", json={"token": self._emailed_token()})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.get_json(),
            {
                "full_name": "Ravi Sharma",
                "email": "ravi@example.com",
                "family_name": "Sharma Household",
                "email_verified": False,
            },
        )
        self.assertEqual(self.client.post("/api/auth/account-setup/details", json={"token": "nope"}).status_code, 404)
        self.assertEqual(self.client.post("/api/auth/account-setup/details", json={}).status_code, 404)

    def test_email_must_be_verified_with_its_code_before_a_password_is_set(self):
        self._add_member()
        token = self._emailed_token()
        too_early = self.client.post(
            "/api/auth/account-setup",
            json={"token": token, "password": STRONG_PASSWORD, "confirm_password": STRONG_PASSWORD},
        )
        self.assertEqual(too_early.status_code, 403)

        for code in ("12345", "abcdef", ""):
            response = self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": code})
            self.assertEqual(response.status_code, 400)
        real_code = self._user("ravi@example.com")["verification_code"]
        wrong_code = "111111" if real_code != "111111" else "222222"
        wrong = self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": wrong_code})
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(self._user("ravi@example.com")["is_verified"], 0)
        no_link = self.client.post("/api/auth/account-setup/verify-email", json={"token": "nope", "code": real_code})
        self.assertEqual(no_link.status_code, 404)

        self.assertEqual(self._verify_email(token).status_code, 200)
        ravi = self._user("ravi@example.com")
        # Verified but not yet active: there is still no password anyone knows.
        self.assertEqual((ravi["is_verified"], ravi["account_status"]), (1, "invited"))
        details = self.client.post("/api/auth/account-setup/details", json={"token": token}).get_json()
        self.assertTrue(details["email_verified"])

    def test_too_many_wrong_codes_lock_the_code(self):
        self._add_member()
        token = self._emailed_token()
        real_code = self._user("ravi@example.com")["verification_code"]
        wrong_code = "111111" if real_code != "111111" else "222222"
        for _ in range(5):
            self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": wrong_code})
        locked = self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": real_code})
        self.assertEqual(locked.status_code, 400)
        self.assertIn("Too many", locked.get_json()["error"])

    def test_a_new_code_can_be_requested_from_the_link_after_the_cooldown(self):
        self._add_member()
        token = self._emailed_token()
        first_code = self._user("ravi@example.com")["verification_code"]

        cooling_down = self.client.post("/api/auth/account-setup/resend-code", json={"token": token})
        self.assertEqual(cooling_down.status_code, 429)
        self.assertGreater(cooling_down.get_json()["retry_after"], 0)

        # Wind the code's issue time back past the cooldown.
        self.db.execute("UPDATE users SET verification_expires_at = %s WHERE email = %s", ("2000-01-01 00:00:00", "ravi@example.com"))
        with patch("routes.auth_routes.EXPOSE_DEV_VERIFICATION_CODE", True):
            response = self.client.post("/api/auth/account-setup/resend-code", json={"token": token})
        self.assertEqual(response.status_code, 200)
        new_code = self._user("ravi@example.com")["verification_code"]
        self.assertEqual(response.get_json()["dev_verification_code"], new_code)
        self.assertEqual(self.sent_emails[-1]["to"], "ravi@example.com")
        self.assertEqual(self._emailed_code(), new_code)
        if new_code != first_code:
            stale = self.client.post("/api/auth/account-setup/verify-email", json={"token": token, "code": first_code})
            self.assertEqual(stale.status_code, 400)

        self.assertEqual(self._verify_email(token).status_code, 200)
        already = self.client.post("/api/auth/account-setup/resend-code", json={"token": token})
        self.assertEqual(already.status_code, 409)

    def test_setting_a_password_activates_the_account_and_signs_in_once(self):
        self._add_member()
        token = self._emailed_token()
        self._verify_email(token)

        weak = self.client.post(
            "/api/auth/account-setup", json={"token": token, "password": "short", "confirm_password": "short"}
        )
        self.assertEqual(weak.status_code, 400)
        mismatch = self.client.post(
            "/api/auth/account-setup",
            json={"token": token, "password": STRONG_PASSWORD, "confirm_password": "Different123"},
        )
        self.assertEqual(mismatch.status_code, 400)

        response = self.client.post(
            "/api/auth/account-setup",
            json={"token": token, "password": STRONG_PASSWORD, "confirm_password": STRONG_PASSWORD},
        )
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertTrue(body["token"])
        self.assertEqual(body["user"]["account_status"], "active")
        self.assertTrue(body["user"]["is_verified"])
        self.assertEqual(body["family"]["name"], "Sharma Household")
        self.assertIsNone(self._user("ravi@example.com")["verification_code"])

        login = self.client.post("/api/auth/login", json={"email": "ravi@example.com", "password": STRONG_PASSWORD})
        self.assertEqual(login.status_code, 200)
        reused = self.client.post(
            "/api/auth/account-setup",
            json={"token": token, "password": "Another123", "confirm_password": "Another123"},
        )
        self.assertEqual(reused.status_code, 404)

    def test_expired_link_is_refused(self):
        self._add_member()
        self._verify_email()
        self.db.execute("UPDATE account_setup_tokens SET expires_at = %s", ("2000-01-01 00:00:00",))
        response = self.client.post(
            "/api/auth/account-setup",
            json={"token": self._emailed_token(), "password": STRONG_PASSWORD, "confirm_password": STRONG_PASSWORD},
        )
        self.assertEqual(response.status_code, 404)
        self.assertEqual(self._user("ravi@example.com")["account_status"], "invited")

    # --- Resending and cancelling ---------------------------------------------------

    def test_resending_replaces_the_link(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        old_token = self._emailed_token()

        response = self.request_as(ADMIN, "POST", f"/api/family/members/{ravi_id}/invite")
        self.assertEqual(response.status_code, 200)
        new_token = self._emailed_token()
        self.assertNotEqual(new_token, old_token)
        self.assertEqual(self._emailed_code(), self._user("ravi@example.com")["verification_code"])
        self.assertEqual(self.client.post("/api/auth/account-setup/details", json={"token": old_token}).status_code, 404)
        self.assertEqual(self.client.post("/api/auth/account-setup/details", json={"token": new_token}).status_code, 200)

    def test_resending_after_verification_sends_only_the_link(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        self._verify_email()

        self.assertEqual(self.request_as(ADMIN, "POST", f"/api/family/members/{ravi_id}/invite").status_code, 200)
        self.assertNotIn("Verify your email with this code", self.sent_emails[-1]["body"])
        self.assertIn("1. Set your password: https://app.example/set-password?token=", self.sent_emails[-1]["body"])

    def test_resend_is_only_for_invited_members_of_your_family(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        self.assertEqual(self.request_as(MEMBER, "POST", f"/api/family/members/{ravi_id}/invite").status_code, 403)
        self.assertEqual(self.request_as(ADMIN, "POST", f"/api/family/members/{MEMBER}/invite").status_code, 409)
        self.assertEqual(
            self.request_as(ADMIN, "POST", f"/api/family/members/{OTHER_FAMILY_ADMIN}/invite").status_code, 404
        )

    def test_removing_an_invited_member_cancels_the_invitation(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        token = self._emailed_token()

        response = self.request_as(ADMIN, "DELETE", f"/api/family/members/{ravi_id}")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(self._user("ravi@example.com"))
        self.assertEqual(self.client.post("/api/auth/account-setup/details", json={"token": token}).status_code, 404)
        # The address is free again, so the person can be added later.
        self.assertEqual(self._add_member().status_code, 201)

    def test_invited_member_with_tasks_is_not_deleted(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, status, priority) VALUES (%s, %s, %s, %s, %s)",
            (FAMILY, "Water the plants", ravi_id, "Pending", "Medium"),
        )
        response = self.request_as(ADMIN, "DELETE", f"/api/family/members/{ravi_id}")
        self.assertEqual(response.status_code, 409)
        self.assertIsNotNone(self._user("ravi@example.com"))

    # --- Invited members can't be given work ---------------------------------------

    def _task_details(self, assigned_to, title="Water the plants"):
        return {"title": title, "description": "", "assigned_to": assigned_to, "priority": "Medium", "due_date": None}

    def _document_details(self, owner_id, expiry_date=None):
        return {
            "title": "Passport",
            "category": "ID Card",
            "owner_id": owner_id,
            "issue_date": None,
            "expiry_date": expiry_date,
            "cloud_link": "",
            "notes": "",
        }

    def _admin(self):
        return self.db.fetch_one("SELECT * FROM users WHERE id = %s", (ADMIN,))

    def _insert_task(self, assigned_to):
        return self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, created_by, status, priority) VALUES (%s, %s, %s, %s, %s, %s)",
            (FAMILY, "Sort the mail", assigned_to, ADMIN, "Pending", "Medium"),
        )

    def test_tasks_cannot_be_given_to_invited_members(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        with self.assertRaises(ValidationError) as raised:
            create_task(FAMILY, self._admin(), self._task_details(ravi_id))
        self.assertIn("Ravi Sharma hasn't set up their account yet", str(raised.exception))

        task_id = self._insert_task(MEMBER)
        with self.assertRaises(ValidationError):
            update_task(FAMILY, task_id, self._admin(), self._task_details(ravi_id))

        # Once they have set up their account, they can be given work.
        self.db.execute("UPDATE users SET account_status = 'active', is_verified = 1 WHERE id = %s", (ravi_id,))
        outcome, task = create_task(FAMILY, self._admin(), self._task_details(ravi_id))
        self.assertIsNone(outcome)
        self.assertEqual(task["assigned_to"], ravi_id)

    def test_a_task_already_given_to_an_invited_member_can_still_be_edited(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        other_id = self._add_member(email="tani@example.com").get_json()["member"]["id"]
        task_id = self._insert_task(ravi_id)

        outcome, task = update_task(FAMILY, task_id, self._admin(), self._task_details(ravi_id, title="Sort all the mail"))
        self.assertIsNone(outcome)
        self.assertEqual((task["title"], task["assigned_to"]), ("Sort all the mail", ravi_id))
        with self.assertRaises(ValidationError):
            update_task(FAMILY, task_id, self._admin(), self._task_details(other_id))

    def test_documents_cannot_belong_to_invited_members(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        with self.assertRaises(ValidationError) as raised:
            create_document(FAMILY, ADMIN, self._document_details(ravi_id))
        self.assertIn("hasn't set up their account yet", str(raised.exception))
        self.assertEqual(create_document(FAMILY, ADMIN, self._document_details(None))["owner_id"], None)
        with self.assertRaises(ValidationError):
            create_document(FAMILY, ADMIN, self._document_details(OTHER_FAMILY_ADMIN))

    def test_a_document_already_owned_by_an_invited_member_can_still_be_edited(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        other_id = self._add_member(email="tani@example.com").get_json()["member"]["id"]
        document_id = self.db.execute(
            "INSERT INTO documents (family_id, title, owner_id, created_by) VALUES (%s, %s, %s, %s)",
            (FAMILY, "Passport", ravi_id, ADMIN),
        )

        self.assertEqual(update_document(FAMILY, document_id, self._document_details(ravi_id))["owner_id"], ravi_id)
        with self.assertRaises(ValidationError):
            update_document(FAMILY, document_id, self._document_details(other_id))

    def test_renewal_tasks_skip_invited_owners(self):
        ravi_id = self._add_member().get_json()["member"]["id"]
        document_id = self.db.execute(
            "INSERT INTO documents (family_id, title, owner_id, created_by) VALUES (%s, %s, %s, %s)",
            (FAMILY, "Passport", ravi_id, ADMIN),
        )
        soon = (date.today() + timedelta(days=10)).isoformat()
        update_document(FAMILY, document_id, self._document_details(ravi_id, expiry_date=soon))

        renewal = self.db.fetch_one("SELECT assigned_to FROM tasks WHERE document_id = %s", (document_id,))
        # The longest-standing active admin renews it until the owner can sign in.
        self.assertEqual(renewal["assigned_to"], ADMIN)

    # --- Deleting the family workspace ---------------------------------------------

    def _fill_family(self, family_id, owner_id):
        self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, status, priority) VALUES (%s, %s, %s, %s, %s)",
            (family_id, "A task", owner_id, "Pending", "Medium"),
        )
        self.db.execute(
            "INSERT INTO documents (family_id, title, owner_id, created_by) VALUES (%s, %s, %s, %s)",
            (family_id, "Passport", owner_id, owner_id),
        )
        appliance_id = self.db.execute(
            "INSERT INTO appliances (family_id, name, created_by) VALUES (%s, %s, %s)",
            (family_id, "Washer", owner_id),
        )
        self.db.execute(
            "INSERT INTO maintenance_records (appliance_id, maintenance_type, maintenance_date, created_by) "
            "VALUES (%s, %s, %s, %s)",
            (appliance_id, "Service", "2027-01-10", owner_id),
        )
        self.db.execute(
            "INSERT INTO purchase_requests (family_id, item_name, requested_by) VALUES (%s, %s, %s)",
            (family_id, "Milk", owner_id),
        )
        self.db.execute(
            "INSERT INTO events (family_id, title, event_type, event_date, created_by) VALUES (%s, %s, %s, %s, %s)",
            (family_id, "Birthday", "Birthday", "2027-02-01", owner_id),
        )
        self.db.execute(
            "INSERT INTO notifications (user_id, title, message, notification_type) VALUES (%s, %s, %s, %s)",
            (owner_id, "Due", "A task is due", "Task"),
        )

    def _count(self, table, family_id):
        return self.db.fetch_one(f"SELECT COUNT(*) AS count FROM {table} WHERE family_id = %s", (family_id,))["count"]

    def _delete_family(self, user_id, confirm_name="Sharma Household"):
        return self.request_as(user_id, "DELETE", "/api/family", json={"confirm_name": confirm_name})

    def test_overview_says_who_may_delete_the_family(self):
        for user_id, expected in ((ADMIN, True), (CREATOR, True), (MEMBER, False)):
            response = self.request_as(user_id, "GET", "/api/family")
            self.assertEqual(response.get_json()["family"]["can_delete"], expected)

    def test_members_who_are_neither_creator_nor_admin_cannot_delete_the_family(self):
        response = self._delete_family(MEMBER)
        self.assertEqual(response.status_code, 403)
        self.assertIsNotNone(self.db.fetch_one("SELECT id FROM families WHERE id = %s", (FAMILY,)))

    def test_family_name_must_be_typed_to_confirm(self):
        for confirm_name in ("Sharma", "", None):
            self.assertEqual(self._delete_family(ADMIN, confirm_name).status_code, 400)
        self.assertIsNotNone(self.db.fetch_one("SELECT id FROM families WHERE id = %s", (FAMILY,)))

    def test_creator_deletes_the_family_and_everything_in_it(self):
        self._fill_family(FAMILY, MEMBER)
        self._fill_family(OTHER_FAMILY, OTHER_FAMILY_ADMIN)
        self.db.execute(
            "INSERT INTO emergency_profiles (user_id, blood_group) VALUES (%s, %s)", (MEMBER, "O+")
        )
        invited_id = self._add_member().get_json()["member"]["id"]

        # Case and spacing don't matter when typing the name back.
        response = self._delete_family(CREATOR, "  sharma household ")
        self.assertEqual(response.status_code, 200)

        self.assertIsNone(self.db.fetch_one("SELECT id FROM families WHERE id = %s", (FAMILY,)))
        for table in ("tasks", "documents", "appliances", "purchase_requests", "events"):
            self.assertEqual(self._count(table, FAMILY), 0, table)
            self.assertEqual(self._count(table, OTHER_FAMILY), 1, table)
        self.assertEqual(self.db.fetch_one("SELECT COUNT(*) AS count FROM maintenance_records")["count"], 1)
        notifications = self.db.fetch_all("SELECT user_id FROM notifications")
        self.assertEqual([row["user_id"] for row in notifications], [OTHER_FAMILY_ADMIN])

        # Members keep their accounts and medical details; the invited account goes with the family.
        for user_id in (ADMIN, MEMBER, CREATOR):
            user = self.db.fetch_one("SELECT family_id, role FROM users WHERE id = %s", (user_id,))
            self.assertEqual((user["family_id"], user["role"]), (None, "Member"))
        self.assertIsNotNone(self.db.fetch_one("SELECT id FROM emergency_profiles WHERE user_id = %s", (MEMBER,)))
        self.assertIsNone(self.db.fetch_one("SELECT id FROM users WHERE id = %s", (invited_id,)))
        self.assertEqual(self.db.fetch_one("SELECT COUNT(*) AS count FROM account_setup_tokens")["count"], 0)
        self.assertEqual(self.db.fetch_one("SELECT family_id FROM users WHERE id = %s", (OTHER_FAMILY_ADMIN,))["family_id"], OTHER_FAMILY)


if __name__ == "__main__":
    unittest.main()
