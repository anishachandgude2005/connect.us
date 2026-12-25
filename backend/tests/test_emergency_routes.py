import sqlite3
import unittest
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.emergency_routes import emergency_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, NO_FAMILY, OUTSIDER = 10, 11, 12, 13, 20
STALE_TIMESTAMP = "2020-01-01 00:00:00"


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class EmergencyProfileTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(1, [
            (ADMIN, "Asha Admin", "admin@example.com", "Family admin", ""),
            (MEMBER_ONE, "Ravi Kumar", "one@example.com", "Member", "Son"),
            (MEMBER_TWO, "Meera Kumar", "two@example.com", "Member", "Daughter"),
        ])
        self._seed_family(2, [(OUTSIDER, "Outsider", "outside@example.com", "Family admin", "")])
        self.db.execute(
            "INSERT INTO users (id, full_name, email, password_hash) VALUES (%s, %s, %s, %s)",
            (NO_FAMILY, "Loner", "loner@example.com", "unused"),
        )

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(emergency_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.emergency_model.get_db", return_value=self.db),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _seed_family(self, family_id, members):
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) VALUES (%s, %s, %s, %s)",
            (family_id, f"Family {family_id}", f"FAM-{family_id}", members[0][0]),
        )
        for user_id, name, email, role, relation in members:
            self.db.execute(
                """
                INSERT INTO users (id, full_name, email, password_hash, family_id, role, relation)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (user_id, name, email, "unused", family_id, role, relation),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, method, path, *, json=None, authenticated=True):
        self.active_user_id = user_id
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.open(method=method, path=path, json=json, headers=headers)

    def _save_profile(self, user_id, **overrides):
        payload = {"blood_group": "O+", "allergies": "Penicillin", **overrides}
        return self.request_as(user_id, "PUT", "/api/emergency/me", json=payload)

    def _add_contact(self, user_id, **overrides):
        payload = {"contact_name": "Dr. Rao", "contact_phone": "+91 98765 43210", "relationship": "Doctor", **overrides}
        return self.request_as(user_id, "POST", "/api/emergency/me/contacts", json=payload)

    def _list(self, user_id, query=""):
        return self.request_as(user_id, "GET", f"/api/emergency{query}")

    # Own profile

    def test_profile_is_empty_until_first_save(self):
        response = self.request_as(MEMBER_ONE, "GET", "/api/emergency/me")
        self.assertEqual(response.status_code, 200)
        profile = response.get_json()["profile"]
        self.assertFalse(profile["has_profile"])
        self.assertEqual(profile["contacts"], [])
        self.assertIsNone(profile["updated_at"])

    def test_save_creates_then_updates_a_single_profile(self):
        response = self._save_profile(MEMBER_ONE, blood_group="ab-")
        self.assertEqual(response.status_code, 200)
        profile = response.get_json()["profile"]
        self.assertTrue(profile["has_profile"])
        self.assertEqual(profile["blood_group"], "AB-")
        self.assertTrue(profile["updated_at"].endswith("Z"))

        response = self._save_profile(MEMBER_ONE, blood_group="B+", allergies="")
        self.assertEqual(response.get_json()["profile"]["blood_group"], "B+")
        self.assertEqual(response.get_json()["profile"]["allergies"], "")
        count = self.db.fetch_one("SELECT COUNT(*) AS n FROM emergency_profiles WHERE user_id = %s", (MEMBER_ONE,))
        self.assertEqual(count["n"], 1)

    def test_blood_group_and_note_lengths_are_validated(self):
        for payload in ({"blood_group": "Z+"}, {"blood_group": ""}, {}, {"blood_group": "O+", "allergies": "x" * 1001}):
            with self.subTest(payload=payload):
                response = self.request_as(MEMBER_ONE, "PUT", "/api/emergency/me", json=payload)
                self.assertEqual(response.status_code, 400)

    # Contacts

    def test_contacts_need_a_saved_profile(self):
        response = self._add_contact(MEMBER_ONE)
        self.assertEqual(response.status_code, 409)

    def test_add_edit_and_remove_contact(self):
        self._save_profile(MEMBER_ONE)
        response = self._add_contact(MEMBER_ONE)
        self.assertEqual(response.status_code, 201)
        contact_id = response.get_json()["contact"]["id"]

        response = self.request_as(
            MEMBER_ONE, "PUT", f"/api/emergency/me/contacts/{contact_id}",
            json={"contact_name": "Dr. Rao", "contact_phone": "080 2222 3333", "relationship": "Family doctor"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["contact"]["contact_phone"], "080 2222 3333")

        contacts = self.request_as(MEMBER_ONE, "GET", "/api/emergency/me").get_json()["profile"]["contacts"]
        self.assertEqual([contact["id"] for contact in contacts], [contact_id])

        response = self.request_as(MEMBER_ONE, "DELETE", f"/api/emergency/me/contacts/{contact_id}")
        self.assertEqual(response.status_code, 200)
        contacts = self.request_as(MEMBER_ONE, "GET", "/api/emergency/me").get_json()["profile"]["contacts"]
        self.assertEqual(contacts, [])

    def test_contact_fields_are_validated(self):
        self._save_profile(MEMBER_ONE)
        for overrides in ({"contact_name": ""}, {"contact_phone": ""}, {"contact_phone": "call me"}, {"relationship": "x" * 16}):
            with self.subTest(overrides=overrides):
                self.assertEqual(self._add_contact(MEMBER_ONE, **overrides).status_code, 400)

    def test_contact_changes_count_as_a_profile_update(self):
        self._save_profile(MEMBER_ONE)
        self.db.execute("UPDATE emergency_profiles SET updated_at = %s WHERE user_id = %s", (STALE_TIMESTAMP, MEMBER_ONE))
        self._add_contact(MEMBER_ONE)
        updated_at = self.db.fetch_one("SELECT updated_at FROM emergency_profiles WHERE user_id = %s", (MEMBER_ONE,))
        self.assertNotEqual(updated_at["updated_at"], STALE_TIMESTAMP)

    def test_nobody_can_change_another_persons_contacts(self):
        self._save_profile(MEMBER_ONE)
        contact_id = self._add_contact(MEMBER_ONE).get_json()["contact"]["id"]
        for user_id in (ADMIN, MEMBER_TWO, OUTSIDER):
            with self.subTest(user_id=user_id):
                response = self.request_as(
                    user_id, "PUT", f"/api/emergency/me/contacts/{contact_id}",
                    json={"contact_name": "Hijack", "contact_phone": "+91 90000 00000"},
                )
                self.assertEqual(response.status_code, 404)
                response = self.request_as(user_id, "DELETE", f"/api/emergency/me/contacts/{contact_id}")
                self.assertEqual(response.status_code, 404)
        self.assertEqual(
            self.db.fetch_one("SELECT contact_name FROM emergency_contacts WHERE id = %s", (contact_id,))["contact_name"],
            "Dr. Rao",
        )

    # Family list

    def test_family_list_shows_every_member_with_contacts(self):
        self._save_profile(MEMBER_ONE)
        self._add_contact(MEMBER_ONE)
        self._save_profile(OUTSIDER)

        response = self._list(MEMBER_TWO, "?page=1")
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual([p["full_name"] for p in body["profiles"]], ["Asha Admin", "Meera Kumar", "Ravi Kumar"])
        self.assertEqual(body["pagination"]["total"], 3)
        ravi = next(p for p in body["profiles"] if p["user_id"] == MEMBER_ONE)
        self.assertTrue(ravi["has_profile"])
        self.assertEqual(ravi["relation"], "Son")
        self.assertEqual(ravi["contacts"][0]["contact_name"], "Dr. Rao")
        self.assertFalse(next(p for p in body["profiles"] if p["user_id"] == ADMIN)["has_profile"])

    def test_family_list_search_status_and_pagination(self):
        self._save_profile(MEMBER_ONE, blood_group="AB+")
        self._save_profile(MEMBER_TWO, blood_group="O-")

        names = lambda response: [p["full_name"] for p in response.get_json()["profiles"]]
        self.assertEqual(names(self._list(ADMIN, "?page=1&search=meera")), ["Meera Kumar"])
        self.assertEqual(names(self._list(ADMIN, "?page=1&search=ab%2B")), ["Ravi Kumar"])
        self.assertEqual(names(self._list(ADMIN, "?page=1&search=daughter")), ["Meera Kumar"])
        self.assertEqual(names(self._list(ADMIN, "?page=1&status=missing")), ["Asha Admin"])
        self.assertEqual(names(self._list(ADMIN, "?page=1&status=added")), ["Meera Kumar", "Ravi Kumar"])

        response = self._list(ADMIN, "?page=2&page_size=2")
        self.assertEqual(names(response), ["Ravi Kumar"])
        self.assertEqual(response.get_json()["pagination"]["total_pages"], 2)

    def test_family_list_rejects_bad_parameters(self):
        for query in ("?status=unknown", "?sort=password_hash", "?page=0"):
            with self.subTest(query=query):
                self.assertEqual(self._list(ADMIN, query).status_code, 400)

    def test_removed_member_takes_their_profile_with_them(self):
        self._save_profile(MEMBER_ONE)
        self.db.execute("UPDATE users SET family_id = NULL WHERE id = %s", (MEMBER_ONE,))
        names = [p["full_name"] for p in self._list(ADMIN).get_json()["profiles"]]
        self.assertNotIn("Ravi Kumar", names)

    # Access

    def test_requires_login_and_a_family(self):
        for method, path in (
            ("GET", "/api/emergency"),
            ("GET", "/api/emergency/me"),
            ("PUT", "/api/emergency/me"),
            ("POST", "/api/emergency/me/contacts"),
        ):
            with self.subTest(method=method, path=path):
                self.assertEqual(self.request_as(None, method, path, json={}, authenticated=False).status_code, 401)
                self.assertEqual(self.request_as(NO_FAMILY, method, path, json={}).status_code, 403)

    def test_admin_create_for_anyone_endpoints_are_gone(self):
        self.assertEqual(self.request_as(ADMIN, "POST", "/api/emergency", json={"user_id": MEMBER_ONE}).status_code, 405)
        self.assertEqual(self.request_as(ADMIN, "PUT", "/api/emergency/1", json={}).status_code, 404)
        self.assertEqual(self.request_as(ADMIN, "DELETE", "/api/emergency/1").status_code, 404)


if __name__ == "__main__":
    unittest.main()
