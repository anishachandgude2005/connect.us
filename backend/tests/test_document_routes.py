import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.document_routes import documents_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, NO_FAMILY, OUTSIDER = 10, 11, 12, 13, 20


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class DocumentRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(1, [
            (ADMIN, "Asha Admin", "admin@example.com", "Family admin"),
            (MEMBER_ONE, "Ravi Kumar", "one@example.com", "Member"),
            (MEMBER_TWO, "Meera Kumar", "two@example.com", "Member"),
        ])
        self._seed_family(2, [(OUTSIDER, "Outsider", "outside@example.com", "Family admin")])
        self.db.execute(
            "INSERT INTO users (id, full_name, email, password_hash) VALUES (%s, %s, %s, %s)",
            (NO_FAMILY, "Loner", "loner@example.com", "unused"),
        )

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(documents_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.document_model.get_db", return_value=self.db),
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
        for user_id, name, email, role in members:
            self.db.execute(
                "INSERT INTO users (id, full_name, email, password_hash, family_id, role) VALUES (%s, %s, %s, %s, %s, %s)",
                (user_id, name, email, "unused", family_id, role),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(method=method, path=path, json=json, headers={"Authorization": "Bearer test-token"})

    def add_document(self, user_id=MEMBER_ONE, **fields):
        response = self.request_as(user_id, "POST", "/api/documents", json={"title": "Passport", **fields})
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["document"]

    def renewal_tasks(self, document_id=None):
        if document_id is None:
            return self.db.fetch_all("SELECT * FROM tasks WHERE is_auto_generated = 1 ORDER BY id")
        return self.db.fetch_all(
            "SELECT * FROM tasks WHERE is_auto_generated = 1 AND document_id = %s ORDER BY id", (document_id,)
        )

    # Creating and validating

    def test_member_adds_document_and_manages_it(self):
        document = self.add_document(
            category="Insurance", owner_id=MEMBER_TWO, issue_date="2024-1-5", expiry_date=days_from_today(400),
            cloud_link="https://drive.example.com/file", notes="Original in the safe",
        )
        self.assertEqual(document["category"], "Insurance")
        self.assertEqual(document["owner_name"], "Meera Kumar")
        self.assertEqual(document["issue_date"], "2024-01-05")
        self.assertEqual(document["expiry_status"], "valid")
        self.assertEqual(document["days_until_expiry"], 400)
        self.assertTrue(document["can_manage"])
        self.assertEqual(document["created_by"], MEMBER_ONE)

    def test_category_defaults_to_other_and_dates_are_optional(self):
        document = self.add_document()
        self.assertEqual(document["category"], "Other")
        self.assertIsNone(document["expiry_date"])
        self.assertEqual(document["expiry_status"], "valid")
        self.assertIsNone(document["days_until_expiry"])
        self.assertEqual(self.renewal_tasks(), [])

    def test_invalid_details_are_rejected(self):
        cases = (
            ({"title": " "}, "Document title is required."),
            ({"title": "Doc", "category": "Recipes"}, "Category must be one of"),
            ({"title": "Doc", "cloud_link": "javascript:alert(1)"}, "Cloud link must be a full web address"),
            ({"title": "Doc", "cloud_link": "https://"}, "Cloud link must be a full web address"),
            ({"title": "Doc", "issue_date": days_from_today(1)}, "Issue date cannot be in the future."),
            ({"title": "Doc", "expiry_date": "2026-02-30"}, "Expiry date must be a valid date"),
            (
                {"title": "Doc", "issue_date": "2024-05-01", "expiry_date": "2024-05-01"},
                "Expiry date must be after the issue date.",
            ),
            ({"title": "Doc", "owner_id": OUTSIDER}, "Choose a document owner from your family."),
            ({"title": "Doc", "owner_id": "abc"}, "Owner is not valid."),
            ({"title": "Doc", "owner_id": True}, "Owner is not valid."),
        )
        for body, message in cases:
            with self.subTest(body=body):
                response = self.request_as(MEMBER_ONE, "POST", "/api/documents", json=body)
                self.assertEqual(response.status_code, 400)
                self.assertIn(message, response.get_json()["error"])
        self.assertEqual(self.db.fetch_one("SELECT COUNT(*) AS n FROM documents")["n"], 0)

    def test_user_without_family_is_refused(self):
        response = self.request_as(NO_FAMILY, "GET", "/api/documents")
        self.assertEqual(response.status_code, 403)

    # Permissions

    def test_only_creator_owner_or_admin_may_change_a_document(self):
        document = self.add_document(MEMBER_ONE)
        path = f"/api/documents/{document['id']}"

        refused = self.request_as(MEMBER_TWO, "PUT", path, json={"title": "Mine now"})
        self.assertEqual(refused.status_code, 403)
        self.assertEqual(self.request_as(MEMBER_TWO, "DELETE", path).status_code, 403)

        listed = self.request_as(MEMBER_TWO, "GET", "/api/documents").get_json()["documents"]
        self.assertFalse(listed[0]["can_manage"])

        handed_over = self.request_as(ADMIN, "PUT", path, json={"title": "Passport", "owner_id": MEMBER_TWO})
        self.assertEqual(handed_over.status_code, 200)
        self.assertTrue(handed_over.get_json()["document"]["can_manage"])

        renamed = self.request_as(MEMBER_TWO, "PUT", path, json={"title": "Meera's passport", "owner_id": MEMBER_TWO})
        self.assertEqual(renamed.status_code, 200)
        self.assertEqual(renamed.get_json()["document"]["title"], "Meera's passport")

    def test_other_family_documents_are_not_found(self):
        document = self.add_document(MEMBER_ONE)
        path = f"/api/documents/{document['id']}"
        self.assertEqual(self.request_as(OUTSIDER, "PUT", path, json={"title": "X"}).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "DELETE", path).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "GET", "/api/documents").get_json()["documents"], [])

    def test_removed_owner_leaves_document_without_owner(self):
        document = self.add_document(ADMIN, owner_id=MEMBER_TWO)
        self.db.execute("DELETE FROM users WHERE id = %s", (MEMBER_TWO,))
        listed = self.request_as(ADMIN, "GET", "/api/documents").get_json()["documents"]
        self.assertEqual(listed[0]["id"], document["id"])
        self.assertIsNone(listed[0]["owner_id"])
        self.assertEqual(listed[0]["owner_name"], "")

    # Listing

    def test_list_filters_searches_pages_and_summarises(self):
        self.add_document(title="Passport", category="Passport", expiry_date=days_from_today(-3))
        self.add_document(title="Car insurance", category="Insurance", expiry_date=days_from_today(10), owner_id=MEMBER_TWO)
        self.add_document(title="Health insurance", category="Insurance", expiry_date=days_from_today(30))
        self.add_document(title="House deed", category="Property", notes="Insurance copy inside")
        self.add_document(title="Licence", category="ID Card", expiry_date=days_from_today(31))

        def titles(query):
            response = self.request_as(ADMIN, "GET", f"/api/documents?{query}")
            self.assertEqual(response.status_code, 200, response.get_json())
            return [document["title"] for document in response.get_json()["documents"]]

        self.assertEqual(
            titles(""), ["Passport", "Car insurance", "Health insurance", "Licence", "House deed"],
        )
        self.assertEqual(titles("expiry_status=expired"), ["Passport"])
        self.assertEqual(titles("expiry_status=expiring_soon"), ["Car insurance", "Health insurance"])
        self.assertEqual(titles("expiry_status=valid"), ["Licence", "House deed"])
        self.assertEqual(titles("category=Insurance"), ["Car insurance", "Health insurance"])
        self.assertEqual(titles(f"owner_id={MEMBER_TWO}"), ["Car insurance"])
        self.assertEqual(titles("search=insurance"), ["Car insurance", "Health insurance", "House deed"])
        self.assertEqual(titles("search=insurance&category=Insurance&expiry_status=expiring_soon"),
                         ["Car insurance", "Health insurance"])
        self.assertEqual(titles("sort=title&order=desc&page=1&page_size=2"), ["Passport", "Licence"])
        licence_id = self.request_as(ADMIN, "GET", "/api/documents?search=Licence").get_json()["documents"][0]["id"]
        self.assertEqual(titles(f"id={licence_id}"), ["Licence"])

        body = self.request_as(ADMIN, "GET", "/api/documents?page=2&page_size=2&category=Insurance").get_json()
        self.assertEqual(body["documents"], [])
        self.assertEqual(body["pagination"], {"page": 2, "page_size": 2, "total": 2, "total_pages": 1})
        self.assertEqual(body["summary"], {"total": 5, "valid": 2, "expiring_soon": 2, "expired": 1})

    def test_invalid_list_filters_are_rejected(self):
        for query in ("expiry_status=soon", "category=Recipes", "owner_id=abc", "sort=notes", "id=abc"):
            with self.subTest(query=query):
                self.assertEqual(self.request_as(ADMIN, "GET", f"/api/documents?{query}").status_code, 400)

    # Renewal reminders

    def test_expiring_document_gets_one_renewal_task_for_its_owner(self):
        document = self.add_document(MEMBER_ONE, owner_id=MEMBER_TWO, expiry_date=days_from_today(14))
        tasks = self.renewal_tasks(document["id"])
        self.assertEqual(len(tasks), 1)
        self.assertEqual(tasks[0]["title"], "Renew Passport")
        self.assertEqual(tasks[0]["assigned_to"], MEMBER_TWO)
        # The app adds renewal tasks itself, so they have no creator.
        self.assertIsNone(tasks[0]["created_by"])
        self.assertEqual(tasks[0]["is_auto_generated"], 1)
        self.assertEqual(tasks[0]["priority"], "Medium")
        self.assertEqual(tasks[0]["due_date"], days_from_today(14))
        self.assertEqual(tasks[0]["family_id"], 1)

    def test_renewal_without_owner_goes_to_an_admin_and_expired_is_high_priority(self):
        document = self.add_document(MEMBER_ONE, expiry_date=days_from_today(-1))
        tasks = self.renewal_tasks(document["id"])
        self.assertEqual(tasks[0]["assigned_to"], ADMIN)
        self.assertEqual(tasks[0]["priority"], "High")

    def test_editing_keeps_the_open_task_in_step(self):
        document = self.add_document(MEMBER_ONE, expiry_date=days_from_today(20))
        path = f"/api/documents/{document['id']}"

        self.request_as(MEMBER_ONE, "PUT", path, json={"title": "Old passport", "expiry_date": days_from_today(5)})
        tasks = self.renewal_tasks(document["id"])
        self.assertEqual(len(tasks), 1)
        self.assertEqual(tasks[0]["title"], "Renew Old passport")
        self.assertEqual(tasks[0]["due_date"], days_from_today(5))

        self.request_as(MEMBER_ONE, "PUT", path, json={"title": "Old passport", "expiry_date": days_from_today(3650)})
        self.assertEqual(self.renewal_tasks(document["id"]), [])

    def test_completed_renewal_is_not_recreated_for_the_same_expiry(self):
        expiry_date = days_from_today(10)
        document = self.add_document(MEMBER_ONE, expiry_date=expiry_date)
        self.db.execute("UPDATE tasks SET status = 'Completed' WHERE document_id = %s", (document["id"],))
        path = f"/api/documents/{document['id']}"

        self.request_as(MEMBER_ONE, "PUT", path, json={"title": "Passport", "expiry_date": expiry_date, "notes": "x"})
        self.assertEqual(len(self.renewal_tasks(document["id"])), 1)

        self.request_as(MEMBER_ONE, "PUT", path, json={"title": "Passport", "expiry_date": days_from_today(12)})
        tasks = self.renewal_tasks(document["id"])
        self.assertEqual([task["status"] for task in tasks], ["Completed", "Pending"])

    def test_deleting_removes_open_task_and_keeps_completed_history(self):
        document = self.add_document(MEMBER_ONE, expiry_date=days_from_today(10))
        self.db.execute("UPDATE tasks SET status = 'Completed' WHERE document_id = %s", (document["id"],))
        path = f"/api/documents/{document['id']}"
        self.request_as(MEMBER_ONE, "PUT", path, json={"title": "Passport", "expiry_date": days_from_today(12)})

        response = self.request_as(MEMBER_ONE, "DELETE", path)
        self.assertEqual(response.status_code, 200)
        remaining = self.renewal_tasks()
        self.assertEqual(len(remaining), 1)
        self.assertEqual(remaining[0]["status"], "Completed")
        self.assertIsNone(remaining[0]["document_id"])
        self.assertEqual(self.request_as(MEMBER_ONE, "DELETE", path).status_code, 404)


if __name__ == "__main__":
    unittest.main()
