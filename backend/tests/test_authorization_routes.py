import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from models import document_model, purchase_model
from routes.appliance_routes import appliances_bp
from routes.document_routes import documents_bp
from routes.event_routes import events_bp
from routes.family_routes import family_bp
from routes.maintenance_routes import maintenance_bp
from routes.purchase_routes import purchases_bp


# Mocked list results whose shape is not a plain list; the rest return [].
LIST_RESULTS = {
    "/api/family": None,
    "/api/documents": ([], {"page": 1, "page_size": 0, "total": 0, "total_pages": 1}, {}),
    "/api/appliances": ([], None, {}),
    "/api/appliances/4/maintenance": ([], None),
}


class AuthorizationRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        register_error_handlers(self.app)
        for blueprint in (
            family_bp,
            purchases_bp,
            documents_bp,
            appliances_bp,
            maintenance_bp,
            events_bp,
        ):
            self.app.register_blueprint(blueprint)
        self.client = self.app.test_client()
        self.user = {
            "id": 5,
            "family_id": 7,
            "full_name": "Test User",
            "role": "Member",
        }
        self.token_patch = patch(
            "config.auth_utils.verify_token", return_value=self.user["id"]
        )
        self.user_patch = patch(
            "models.user_model.find_user_by_id", side_effect=lambda user_id: self.user
        )
        self.token_patch.start()
        self.user_patch.start()
        self.addCleanup(self.token_patch.stop)
        self.addCleanup(self.user_patch.stop)

    def request_as_user(self, method, path, *, json=None, authenticated=True):
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.open(method=method, path=path, json=json, headers=headers)

    def test_member_is_denied_every_admin_write_route(self):
        requests = (
            ("PUT", "/api/family", {"name": "New name"}),
            ("PUT", "/api/family/members/99", {"role": "Member"}),
            ("DELETE", "/api/family/members/99", None),
            ("PATCH", "/api/purchases/99/status", {"status": "Approved"}),
            ("PATCH", "/api/purchases/99/status", {"status": "Rejected"}),
            ("POST", "/api/appliances", {"name": "Appliance"}),
            ("PUT", "/api/appliances/99", {"name": "Appliance"}),
            ("DELETE", "/api/appliances/99", None),
            (
                "POST",
                "/api/appliances/99/maintenance",
                {"maintenance_type": "Repair", "maintenance_date": date.today().isoformat()},
            ),
            ("PUT", "/api/maintenance/99", {}),
            ("PATCH", "/api/maintenance/99/complete", {}),
            ("PATCH", "/api/maintenance/99/cancel", None),
            ("DELETE", "/api/maintenance/99", None),
            (
                "POST",
                "/api/events",
                {"title": "Event", "event_date": date.today().isoformat()},
            ),
            (
                "PUT",
                "/api/events/99",
                {"title": "Event", "event_date": date.today().isoformat()},
            ),
            ("DELETE", "/api/events/99", None),
        )
        for method, path, body in requests:
            with self.subTest(method=method, path=path):
                response = self.request_as_user(method, path, json=body)
                self.assertEqual(response.status_code, 403)

    def test_unauthenticated_user_gets_401_for_admin_writes(self):
        for method, path in (
            ("PUT", "/api/family"),
            ("PATCH", "/api/purchases/99/status"),
            ("POST", "/api/appliances"),
            ("PATCH", "/api/maintenance/99/complete"),
        ):
            with self.subTest(method=method, path=path):
                response = self.request_as_user(
                    method, path, json={}, authenticated=False
                )
                self.assertEqual(response.status_code, 401)

    def test_admin_can_write_records_and_status_changes(self):
        self.user["role"] = "Family admin"
        cases = (
            (
                "PUT",
                "/api/family",
                {"name": "New name"},
                "routes.family_routes.update_family_details",
                {
                    "id": 7,
                    "name": "New name",
                    "invite_code": "FAM-TEST",
                    "created_by": 5,
                },
                200,
            ),
            (
                "PATCH",
                "/api/purchases/12/status",
                {"status": "Approved"},
                "routes.purchase_routes.update_purchase_status",
                ({"id": 12}, ""),
                200,
            ),
            (
                "POST",
                "/api/documents",
                {"title": "Insurance"},
                "routes.document_routes.create_document",
                {"id": 12},
                201,
            ),
            (
                "POST",
                "/api/appliances",
                {"name": "Dishwasher"},
                "routes.appliance_routes.create_appliance",
                {"id": 12},
                201,
            ),
            (
                "POST",
                "/api/appliances/4/maintenance",
                {
                    "maintenance_type": "Repair",
                    "maintenance_date": date.today().isoformat(),
                },
                "routes.maintenance_routes.create_maintenance_record",
                {"id": 12},
                201,
            ),
            (
                "POST",
                "/api/events",
                {"title": "Birthday", "event_date": date.today().isoformat()},
                "routes.event_routes.create_event",
                {"id": 12},
                201,
            ),
        )
        for method, path, body, target, result, expected_status in cases:
            with self.subTest(method=method, path=path):
                with patch(target, return_value=result) as operation:
                    response = self.request_as_user(method, path, json=body)
                self.assertEqual(response.status_code, expected_status)
                self.assertEqual(
                    operation.call_args.kwargs.get(
                        "family_id",
                        operation.call_args.args[0]
                        if operation.call_args.args
                        else None,
                    ),
                    7,
                )

    def test_member_get_routes_remain_available_and_family_scoped(self):
        cases = (
            ("GET", "/api/family", "routes.family_routes.get_family_by_id"),
            ("GET", "/api/purchases", "routes.purchase_routes.list_purchase_requests"),
            ("GET", "/api/documents", "routes.document_routes.list_documents"),
            ("GET", "/api/appliances", "routes.appliance_routes.list_appliances"),
            ("GET", "/api/appliances/4/maintenance", "routes.maintenance_routes.list_maintenance_records"),
            ("GET", "/api/events", "routes.event_routes.list_events"),
        )
        for method, path, target in cases:
            with self.subTest(path=path):
                result = LIST_RESULTS.get(path, [])
                with patch(target, return_value=result) as operation:
                    if path == "/api/family":
                        with patch(
                            "routes.family_routes.get_family_members",
                            return_value=[],
                        ):
                            response = self.request_as_user(method, path)
                    else:
                        response = self.request_as_user(method, path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(operation.call_args.args[0], 7)

    def test_family_overview_returns_no_invitation_data(self):
        for role in ("Member", "Family admin"):
            with self.subTest(role=role):
                self.user["role"] = role
                with patch("routes.family_routes.get_family_by_id", return_value=None), patch(
                    "routes.family_routes.get_family_members", return_value=[]
                ):
                    response = self.request_as_user("GET", "/api/family")
                self.assertEqual(response.status_code, 200)
                self.assertNotIn("invitations", response.get_json())

    def test_member_purchase_changes_are_limited_to_their_own_request(self):
        with patch(
            "routes.purchase_routes.update_purchase_request",
            return_value={"id": 12},
        ) as update:
            response = self.request_as_user(
                "PUT", "/api/purchases/12", json={"item_name": "Updated"}
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(update.call_args.args[:2], (7, 12))
        self.assertEqual(update.call_args.kwargs["requester_id"], 5)

        with patch(
            "routes.purchase_routes.delete_purchase_request", return_value=False
        ) as delete:
            response = self.request_as_user("DELETE", "/api/purchases/13")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(delete.call_args.args, (7, 13))
        self.assertEqual(delete.call_args.kwargs["requester_id"], 5)

    def test_member_can_submit_a_purchase_request(self):
        with patch(
            "routes.purchase_routes.create_purchase_request",
            return_value={"id": 14, "status": "Requested"},
        ) as create:
            response = self.request_as_user(
                "POST", "/api/purchases", json={"item_name": "Vacuum"}
            )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["purchase"]["status"], "Requested")
        self.assertEqual(create.call_args.args[0], 7)
        self.assertEqual(create.call_args.args[1]["id"], 5)

    def test_admin_can_edit_and_delete_any_family_purchase_request(self):
        self.user["role"] = "Family admin"
        with patch(
            "routes.purchase_routes.update_purchase_request",
            return_value={"id": 12},
        ) as update:
            response = self.request_as_user(
                "PUT", "/api/purchases/12", json={"item_name": "Updated"}
            )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(update.call_args.kwargs["requester_id"])

        with patch(
            "routes.purchase_routes.delete_purchase_request", return_value=True
        ) as delete:
            response = self.request_as_user("DELETE", "/api/purchases/12")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(delete.call_args.kwargs["requester_id"])

    def test_only_canonical_roles_can_be_assigned(self):
        self.user["role"] = "Family admin"
        response = self.request_as_user(
            "PUT", "/api/family/members/9", json={"role": "Owner"}
        )
        self.assertEqual(response.status_code, 400)

        response = self.request_as_user(
            "POST",
            "/api/family/members",
            json={
                "full_name": "Member",
                "email": "member@example.com",
                "role": "Owner",
            },
        )
        self.assertEqual(response.status_code, 405)

    def test_resource_updates_stay_scoped_to_current_family(self):
        self.user["role"] = "Family admin"
        with patch("routes.event_routes.update_event", return_value=None) as update:
            response = self.request_as_user(
                "PUT",
                "/api/events/999",
                json={
                    "title": "Other family's event",
                    "event_date": date.today().isoformat(),
                },
            )
        self.assertEqual(response.status_code, 404)
        update.assert_called_once()
        self.assertEqual(update.call_args.args[0], 7)
        self.assertEqual(update.call_args.args[1], 999)


class DocumentReminderCompatibilityTests(unittest.TestCase):
    def test_document_renewal_reminder_creates_one_linked_task(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        _init_sqlite_tables(connection)

        class KeepOpenDBConnection(DBConnection):
            def close(self):
                pass

        db = KeepOpenDBConnection(connection, is_sqlite=True)
        db.execute(
            "INSERT INTO users (id, full_name, email, password_hash, family_id) "
            "VALUES (%s, %s, %s, %s, %s)",
            (5, "Test User", "test@example.com", "unused", 7),
        )
        with patch("models.document_model.get_db", return_value=db):
            document = document_model.create_document(
                7,
                5,
                {
                    "title": "Passport",
                    "category": "Passport",
                    "owner_id": None,
                    "issue_date": None,
                    "expiry_date": (date.today() + timedelta(days=14)).isoformat(),
                    "cloud_link": None,
                    "notes": None,
                },
            )
            reminders = db.fetch_all(
                "SELECT * FROM tasks WHERE family_id = %s AND maintenance_id IS NULL",
                (7,),
            )
        self.assertIsNotNone(document)
        self.assertEqual(len(reminders), 1)
        self.assertEqual(reminders[0]["status"], "Pending")
        self.assertEqual(reminders[0]["document_id"], document["id"])
        connection.close()


class PurchaseOwnershipModelTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        _init_sqlite_tables(connection)

        class KeepOpenDBConnection(DBConnection):
            def close(self):
                pass

        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.addCleanup(connection.close)

    def test_member_cannot_edit_or_delete_another_members_request(self):
        db = self.db
        with patch("models.purchase_model.get_db", return_value=db):
            own_id = db.execute(
                """
                INSERT INTO purchase_requests (
                    family_id, item_name, requested_by, requested_by_name
                )
                VALUES (%s, %s, %s, %s)
                """,
                (7, "Own request", 5, "Member"),
            )
            other_id = db.execute(
                """
                INSERT INTO purchase_requests (
                    family_id, item_name, requested_by, requested_by_name
                )
                VALUES (%s, %s, %s, %s)
                """,
                (7, "Other request", 6, "Other member"),
            )

            updated = purchase_model.update_purchase_request(
                7, other_id, {"item_name": "Hijacked"}, requester_id=5
            )
            deleted = purchase_model.delete_purchase_request(
                7, other_id, requester_id=5
            )
            own_updated = purchase_model.update_purchase_request(
                7, own_id, {"item_name": "Updated own request"}, requester_id=5
            )
            own_deleted = purchase_model.delete_purchase_request(
                7, own_id, requester_id=5
            )

        self.assertIsNone(updated)
        self.assertFalse(deleted)
        self.assertEqual(own_updated["item_name"], "Updated own request")
        self.assertTrue(own_deleted)
        remaining = db.fetch_one(
            "SELECT item_name FROM purchase_requests WHERE id = %s", (other_id,)
        )
        self.assertEqual(remaining["item_name"], "Other request")

    def test_member_cannot_change_own_request_after_admin_has_acted_on_it(self):
        rewrite = {"item_name": "4K TV", "estimated_price": 2000, "quantity": 5}
        with patch("models.purchase_model.get_db", return_value=self.db):
            for status in ("Approved", "Ordered", "Delivered", "Rejected"):
                with self.subTest(status=status):
                    item_id = self.db.execute(
                        """
                        INSERT INTO purchase_requests (
                            family_id, item_name, estimated_price, quantity,
                            status, requested_by, requested_by_name
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s)
                        """,
                        (7, "Pen", 5, 1, status, 5, "Member"),
                    )

                    updated = purchase_model.update_purchase_request(
                        7, item_id, rewrite, requester_id=5
                    )
                    deleted = purchase_model.delete_purchase_request(
                        7, item_id, requester_id=5
                    )

                    self.assertIsNone(updated)
                    self.assertFalse(deleted)
                    stored = self.db.fetch_one(
                        "SELECT * FROM purchase_requests WHERE id = %s", (item_id,)
                    )
                    self.assertEqual(stored["item_name"], "Pen")
                    self.assertEqual(stored["quantity"], 1)
                    self.assertEqual(stored["status"], status)

                    admin_updated = purchase_model.update_purchase_request(
                        7, item_id, {"notes": "Admin note"}, requester_id=None
                    )
                    self.assertEqual(admin_updated["notes"], "Admin note")
                    self.assertTrue(
                        purchase_model.delete_purchase_request(
                            7, item_id, requester_id=None
                        )
                    )


if __name__ == "__main__":
    unittest.main()
