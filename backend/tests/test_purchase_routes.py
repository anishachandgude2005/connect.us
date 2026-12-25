import sqlite3
import unittest
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.purchase_routes import purchases_bp

ADMIN, MEMBER, ADMIN_TWO, MEMBER_TWO, OUTSIDER = 10, 11, 12, 13, 20


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class PurchaseRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(1, [
            (ADMIN, "Asha Admin", "Family admin"),
            (MEMBER, "Ravi Member", "Member"),
            (ADMIN_TWO, "Kiran Admin", "Family admin"),
            (MEMBER_TWO, "Meera Member", "Member"),
        ])
        self._seed_family(2, [(OUTSIDER, "Outsider", "Family admin")])

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(purchases_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.purchase_model.get_db", return_value=self.db),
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
        for user_id, name, role in members:
            self.db.execute(
                "INSERT INTO users (id, full_name, email, password_hash, family_id, role) VALUES (%s, %s, %s, %s, %s, %s)",
                (user_id, name, f"user{user_id}@example.com", "unused", family_id, role),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(method=method, path=path, json=json, headers={"Authorization": "Bearer test-token"})

    def add_request(self, user_id=MEMBER, **fields):
        response = self.request_as(user_id, "POST", "/api/purchases", json={"item_name": "Vacuum cleaner", **fields})
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["purchase"]

    def set_status(self, purchase_id, status, user_id=ADMIN):
        return self.request_as(user_id, "PATCH", f"/api/purchases/{purchase_id}/status", json={"status": status})

    def list_purchases(self, user_id=MEMBER, query=""):
        response = self.request_as(user_id, "GET", f"/api/purchases{query}")
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()

    def test_member_submits_a_pending_request(self):
        purchase = self.add_request(
            product_url="https://shop.example.com/vacuum",
            estimated_price="12499.50",
            priority="High",
            notes="  The old one stopped working  ",
        )
        self.assertEqual(purchase["status"], "Pending")
        self.assertEqual(purchase["requested_by"], MEMBER)
        self.assertEqual(purchase["requested_by_name"], "Ravi Member")
        self.assertEqual(purchase["estimated_price"], 12499.5)
        self.assertEqual(purchase["priority"], "High")
        self.assertEqual(purchase["notes"], "The old one stopped working")
        self.assertIsNone(purchase["handled_by"])
        self.assertIsNone(purchase["handled_at"])
        self.assertTrue(purchase["can_manage"])
        self.assertIsNotNone(purchase["created_at"])

    def test_optional_fields_default_to_empty_and_priority_to_medium(self):
        purchase = self.add_request()
        self.assertEqual(purchase["priority"], "Medium")
        self.assertEqual(purchase["product_url"], "")
        self.assertIsNone(purchase["estimated_price"])
        self.assertEqual(purchase["notes"], "")

    def test_invalid_details_are_rejected(self):
        cases = (
            ({"item_name": "   "}, "Item name is required."),
            ({"item_name": "x" * 201}, "Item name must be 200 characters or fewer."),
            ({"product_url": "javascript:alert(1)"}, "Product link must be a full web address"),
            ({"estimated_price": "-5"}, "Estimated price must be zero or more."),
            ({"estimated_price": "10.999"}, "Estimated price can have at most two decimal places."),
            ({"estimated_price": "abc"}, "Estimated price must be a number."),
            ({"priority": "Urgent"}, "Priority must be one of: Low, Medium, High."),
        )
        for fields, message in cases:
            with self.subTest(fields=fields):
                response = self.request_as(
                    MEMBER, "POST", "/api/purchases", json={"item_name": "Vacuum cleaner", **fields}
                )
                self.assertEqual(response.status_code, 400)
                self.assertIn(message, response.get_json()["error"])
        self.assertEqual(self.list_purchases()["summary"]["total"], 0)

    def test_list_pages_searches_filters_and_counts_the_whole_family(self):
        vacuum = self.add_request(item_name="Vacuum cleaner", priority="High")
        filters = self.add_request(item_name="Water filter", notes="RO cartridge")
        kettle = self.add_request(MEMBER_TWO, item_name="Kettle", notes="Replace the cartridge-free one")
        self.add_request(ADMIN, item_name="Rice cooker", priority="Low")
        self.add_request(OUTSIDER, item_name="Other family's sofa")
        self.assertEqual(self.set_status(vacuum["id"], "Approved").status_code, 200)
        self.assertEqual(self.set_status(kettle["id"], "Rejected").status_code, 200)

        first_page = self.list_purchases(query="?page=1&page_size=3")
        self.assertEqual(first_page["pagination"], {"page": 1, "page_size": 3, "total": 4, "total_pages": 2})
        # Newest first by default.
        self.assertEqual([item["item_name"] for item in first_page["purchases"]], ["Rice cooker", "Kettle", "Water filter"])

        searched = self.list_purchases(query="?search=CARTRIDGE")
        self.assertEqual({item["id"] for item in searched["purchases"]}, {filters["id"], kettle["id"]})

        pending = self.list_purchases(query="?status=Pending")
        self.assertEqual({item["item_name"] for item in pending["purchases"]}, {"Water filter", "Rice cooker"})
        high = self.list_purchases(query="?priority=High")
        self.assertEqual([item["id"] for item in high["purchases"]], [vacuum["id"]])
        linked = self.list_purchases(query=f"?id={kettle['id']}")
        self.assertEqual([item["id"] for item in linked["purchases"]], [kettle["id"]])

        by_name = self.list_purchases(query="?sort=item_name&order=asc")
        self.assertEqual(by_name["purchases"][0]["item_name"], "Kettle")
        self.assertIsNone(by_name["pagination"])

        self.assertEqual(
            pending["summary"],
            {"total": 4, "Pending": 2, "Approved": 1, "Rejected": 1, "Bought": 0},
        )

    def test_list_rejects_unknown_filters_and_sorts(self):
        for query in ("?status=Ordered", "?priority=Urgent", "?sort=quantity", "?page=0", "?id=abc"):
            with self.subTest(query=query):
                response = self.request_as(MEMBER, "GET", f"/api/purchases{query}")
                self.assertEqual(response.status_code, 400)

    def test_list_flags_which_requests_each_user_can_manage(self):
        own_pending = self.add_request(item_name="Own pending")
        own_reviewed = self.add_request(item_name="Own reviewed")
        someone_elses = self.add_request(MEMBER_TWO, item_name="Someone else's")
        self.set_status(own_reviewed["id"], "Approved")

        member_view = {item["id"]: item["can_manage"] for item in self.list_purchases(MEMBER)["purchases"]}
        self.assertEqual(
            member_view,
            {own_pending["id"]: True, own_reviewed["id"]: False, someone_elses["id"]: False},
        )
        admin_view = self.list_purchases(ADMIN)["purchases"]
        self.assertTrue(all(item["can_manage"] for item in admin_view))

    def test_member_edits_only_their_own_pending_request(self):
        own = self.add_request(item_name="Pen")
        response = self.request_as(
            MEMBER,
            "PUT",
            f"/api/purchases/{own['id']}",
            json={"item_name": "Fountain pen", "estimated_price": 250, "priority": "Low"},
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        updated = response.get_json()["purchase"]
        self.assertEqual((updated["item_name"], updated["estimated_price"], updated["priority"]), ("Fountain pen", 250.0, "Low"))
        # PUT replaces every field, so leaving notes out clears them.
        self.assertEqual(updated["notes"], "")

        someone_elses = self.add_request(MEMBER_TWO, item_name="Headphones")
        response = self.request_as(MEMBER, "PUT", f"/api/purchases/{someone_elses['id']}", json={"item_name": "Hijacked"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["error"], "You can only change requests you made.")

        self.set_status(own["id"], "Approved")
        response = self.request_as(MEMBER, "PUT", f"/api/purchases/{own['id']}", json={"item_name": "4K TV"})
        self.assertEqual(response.status_code, 403)
        self.assertIn("already been reviewed", response.get_json()["error"])

        stored = self.db.fetch_one("SELECT item_name FROM purchase_requests WHERE id = %s", (someone_elses["id"],))
        self.assertEqual(stored["item_name"], "Headphones")

        response = self.request_as(ADMIN, "PUT", f"/api/purchases/{own['id']}", json={"item_name": "Pen set"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["purchase"]["status"], "Approved")

    def test_member_deletes_only_their_own_pending_request(self):
        own = self.add_request()
        reviewed = self.add_request(item_name="Reviewed")
        someone_elses = self.add_request(MEMBER_TWO)
        self.set_status(reviewed["id"], "Rejected")

        self.assertEqual(self.request_as(MEMBER, "DELETE", f"/api/purchases/{someone_elses['id']}").status_code, 403)
        self.assertEqual(self.request_as(MEMBER, "DELETE", f"/api/purchases/{reviewed['id']}").status_code, 403)
        self.assertEqual(self.request_as(MEMBER, "DELETE", f"/api/purchases/{own['id']}").status_code, 200)
        self.assertEqual(self.request_as(ADMIN, "DELETE", f"/api/purchases/{reviewed['id']}").status_code, 200)
        remaining = [item["id"] for item in self.list_purchases(ADMIN)["purchases"]]
        self.assertEqual(remaining, [someone_elses["id"]])

    def test_admins_review_then_mark_bought_recording_who_and_when(self):
        purchase = self.add_request()

        response = self.set_status(purchase["id"], "Approved")
        self.assertEqual(response.status_code, 200, response.get_json())
        approved = response.get_json()["purchase"]
        self.assertEqual(approved["status"], "Approved")
        self.assertEqual((approved["handled_by"], approved["handled_by_name"]), (ADMIN, "Asha Admin"))
        self.assertIsNotNone(approved["handled_at"])

        response = self.set_status(purchase["id"], "Bought", user_id=ADMIN_TWO)
        self.assertEqual(response.status_code, 200)
        bought = response.get_json()["purchase"]
        self.assertEqual(bought["status"], "Bought")
        self.assertEqual(bought["handled_by_name"], "Kiran Admin")

        rejected = self.set_status(self.add_request()["id"], "Rejected").get_json()["purchase"]
        self.assertEqual(rejected["status"], "Rejected")

    def test_status_changes_follow_the_workflow(self):
        rejected = self.add_request()
        self.set_status(rejected["id"], "Rejected")
        pending = self.add_request()
        approved = self.add_request()
        self.set_status(approved["id"], "Approved")

        cases = (
            (rejected["id"], "Approved", "This request is rejected. Only pending requests can be approved."),
            (pending["id"], "Bought", "This request is pending. Only approved requests can be marked as bought."),
            (approved["id"], "Approved", "This request is approved. Only pending requests can be approved."),
            (approved["id"], "Rejected", "This request is approved. Only pending requests can be rejected."),
        )
        for purchase_id, status, message in cases:
            with self.subTest(status=status):
                response = self.set_status(purchase_id, status)
                self.assertEqual(response.status_code, 409)
                self.assertEqual(response.get_json()["error"], message)

        statuses = {item["id"]: item["status"] for item in self.list_purchases()["purchases"]}
        self.assertEqual(statuses, {rejected["id"]: "Rejected", pending["id"]: "Pending", approved["id"]: "Approved"})

    def test_status_must_be_a_review_outcome(self):
        purchase = self.add_request()
        for body in ({"status": "Pending"}, {"status": "Ordered"}, {}):
            with self.subTest(body=body):
                response = self.request_as(ADMIN, "PATCH", f"/api/purchases/{purchase['id']}/status", json=body)
                self.assertEqual(response.status_code, 400)

    def test_members_cannot_change_status(self):
        purchase = self.add_request()
        self.assertEqual(self.set_status(purchase["id"], "Approved", user_id=MEMBER).status_code, 403)
        self.assertEqual(self.list_purchases()["purchases"][0]["status"], "Pending")

    def test_requests_of_another_family_are_not_found(self):
        purchase = self.add_request()
        for method, path, body in (
            ("PUT", f"/api/purchases/{purchase['id']}", {"item_name": "Mine now"}),
            ("PATCH", f"/api/purchases/{purchase['id']}/status", {"status": "Approved"}),
            ("DELETE", f"/api/purchases/{purchase['id']}", None),
        ):
            with self.subTest(method=method):
                response = self.request_as(OUTSIDER, method, path, json=body)
                self.assertEqual(response.status_code, 404)
        self.assertEqual(self.list_purchases(OUTSIDER)["purchases"], [])

    def test_requests_keep_the_requester_name_after_they_leave_the_family(self):
        purchase = self.add_request()
        self.db.execute("UPDATE users SET family_id = NULL WHERE id = %s", (MEMBER,))
        listed = self.list_purchases(ADMIN)["purchases"]
        self.assertEqual([(item["id"], item["requested_by_name"]) for item in listed], [(purchase["id"], "Ravi Member")])


if __name__ == "__main__":
    unittest.main()
