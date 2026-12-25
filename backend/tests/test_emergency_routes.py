import sqlite3
import unittest
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from routes.emergency_routes import emergency_bp


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class EmergencyAuthorizationTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(1, [
            (10, "Admin", "admin@example.com", "Family admin", ""),
            (11, "Member One", "one@example.com", "Member", "Sibling"),
            (12, "Member Two", "two@example.com", "Member", "Parent"),
        ])
        self._seed_family(2, [(20, "Outsider", "outside@example.com", "Family admin", "")])
        self.admin_profile_id = self._create_profile(11, "Member One")
        self.member_profile_id = self._create_profile(12, "Member Two")
        self.outside_profile_id = self._create_profile(20, "Outsider", family_id=2)

        self.app = Flask(__name__)
        self.app.register_blueprint(emergency_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one(
                    "SELECT * FROM users WHERE id = %s", (user_id,)
                ),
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
            "INSERT INTO families (id, name, invite_code, created_by) "
            "VALUES (%s, %s, %s, %s)",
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

    def _create_profile(self, user_id, name, family_id=1):
        profile_id = self.db.execute(
            """
            INSERT INTO emergency_profiles (
                family_id, user_id, member_name, relation, blood_group,
                emergency_contact_name, emergency_contact_phone
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                family_id,
                user_id,
                name,
                "Family member",
                "O+",
                "Emergency Contact",
                "123456789",
            ),
        )
        return profile_id

    def _verify_token(self, token):
        if token != "test-token":
            return None
        return self.active_user_id

    def request_as(self, user_id, method, path, *, json=None, authenticated=True):
        self.active_user_id = user_id
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.open(method=method, path=path, json=json, headers=headers)

    @staticmethod
    def _valid_payload():
        return {
            "member_name": "Spoofed Name",
            "blood_group": "A+",
            "emergency_contact_name": "Contact",
            "emergency_contact_phone": "987654321",
        }

    def test_admin_can_view_and_manage_all_family_profiles(self):
        response = self.request_as(10, "GET", "/api/emergency")
        self.assertEqual(response.status_code, 200)
        profiles = response.get_json()["profiles"]
        self.assertEqual(
            {profile["id"] for profile in profiles},
            {self.admin_profile_id, self.member_profile_id},
        )
        self.assertNotIn(self.outside_profile_id, {p["id"] for p in profiles})

        response = self.request_as(
            10, "PUT", f"/api/emergency/{self.member_profile_id}",
            json={"allergies": "Pollen"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["profile"]["allergies"], "Pollen")

        response = self.request_as(10, "DELETE", f"/api/emergency/{self.member_profile_id}")
        self.assertEqual(response.status_code, 200)

    def test_member_can_view_and_manage_only_their_own_profile(self):
        response = self.request_as(12, "GET", "/api/emergency")
        self.assertEqual(response.status_code, 200)
        profiles = response.get_json()["profiles"]
        self.assertEqual([profile["id"] for profile in profiles], [self.member_profile_id])

        response = self.request_as(
            12,
            "PUT",
            f"/api/emergency/{self.member_profile_id}",
            json={"allergies": "Pollen"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["profile"]["allergies"], "Pollen")

        response = self.request_as(12, "DELETE", f"/api/emergency/{self.member_profile_id}")
        self.assertEqual(response.status_code, 200)

    def test_member_cannot_create_or_modify_profile_for_another_member(self):
        response = self.request_as(
            12,
            "POST",
            "/api/emergency",
            json={
                **self._valid_payload(),
                "user_id": 11,
                "member_name": "Spoofed",
            },
        )
        self.assertEqual(response.status_code, 201)
        created = response.get_json()["profile"]
        self.assertEqual(created["user_id"], 12)
        self.assertEqual(created["member_name"], "Member Two")

        response = self.request_as(
            12,
            "PUT",
            f"/api/emergency/{self.admin_profile_id}",
            json={"allergies": "Unauthorized"},
        )
        self.assertEqual(response.status_code, 404)
        response = self.request_as(12, "DELETE", f"/api/emergency/{self.admin_profile_id}")
        self.assertEqual(response.status_code, 404)

    def test_admin_cannot_create_profile_linked_to_cross_family_user(self):
        response = self.request_as(
            10,
            "POST",
            "/api/emergency",
            json={**self._valid_payload(), "user_id": 20},
        )
        self.assertEqual(response.status_code, 400)

    def test_member_cannot_access_another_family_profile(self):
        response = self.request_as(
            12,
            "PUT",
            f"/api/emergency/{self.outside_profile_id}",
            json={"allergies": "Unauthorized"},
        )
        self.assertEqual(response.status_code, 404)

    def test_unauthenticated_requests_receive_401(self):
        for method, path in (
            ("GET", "/api/emergency"),
            ("POST", "/api/emergency"),
            ("PUT", f"/api/emergency/{self.member_profile_id}"),
            ("DELETE", f"/api/emergency/{self.member_profile_id}"),
        ):
            with self.subTest(method=method):
                response = self.request_as(
                    None,
                    method,
                    path,
                    json=self._valid_payload(),
                    authenticated=False,
                )
                self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
