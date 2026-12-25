import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.appliance_routes import appliances_bp
from routes.maintenance_routes import maintenance_bp

ADMIN, MEMBER, ADMIN_TWO, OUTSIDER = 10, 11, 12, 20


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class ApplianceTestCase(unittest.TestCase):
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
        ])
        self._seed_family(2, [(OUTSIDER, "Outsider", "Family admin")])

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(appliances_bp)
        self.app.register_blueprint(maintenance_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.appliance_model.get_db", return_value=self.db),
            patch("models.maintenance_model.get_db", return_value=self.db),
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

    def add_appliance(self, user_id=ADMIN, **fields):
        response = self.request_as(user_id, "POST", "/api/appliances", json={"name": "Fridge", **fields})
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["appliance"]

    def add_record(self, appliance_id, user_id=ADMIN, **fields):
        body = {"maintenance_type": "Routine service", "maintenance_date": days_from_today(10), **fields}
        response = self.request_as(user_id, "POST", f"/api/appliances/{appliance_id}/maintenance", json=body)
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["maintenance_record"]

    def tasks_for(self, record_id):
        return self.db.fetch_all("SELECT * FROM tasks WHERE maintenance_id = %s ORDER BY id", (record_id,))


class ApplianceRouteTests(ApplianceTestCase):
    def test_admin_adds_appliance_with_cover_statuses(self):
        appliance = self.add_appliance(
            brand_model="LG GL-T292", serial_number="SN-123", purchase_date="2024-1-5",
            warranty_end_date=days_from_today(10), amc_start_date=days_from_today(-20), amc_end_date=days_from_today(400),
        )
        self.assertEqual(appliance["purchase_date"], "2024-01-05")
        self.assertEqual(appliance["warranty_status"], "expiring_soon")
        self.assertEqual(appliance["amc_status"], "valid")
        self.assertEqual(appliance["maintenance_count"], 0)
        self.assertIsNone(appliance["next_maintenance_date"])
        self.assertEqual(appliance["created_by_name"], "Asha Admin")

        undated = self.add_appliance(name="Old fan")
        self.assertEqual(undated["warranty_status"], "not_available")
        self.assertEqual(undated["amc_status"], "not_available")

    def test_invalid_details_are_rejected(self):
        cases = (
            ({"name": " "}, "Appliance name is required."),
            ({"name": "TV", "purchase_date": days_from_today(1)}, "Purchase date cannot be in the future."),
            ({"name": "TV", "purchase_date": "2024-05-01", "warranty_end_date": "2024-04-01"},
             "Warranty end date must be after the purchase date."),
            ({"name": "TV", "amc_start_date": "2025-05-01", "amc_end_date": "2025-05-01"},
             "AMC end date must be after the AMC start date."),
            ({"name": "TV", "amc_start_date": "2025-05-01"}, "Enter the AMC end date as well."),
            ({"name": "TV", "warranty_end_date": "2025-13-01"}, "Warranty end date must be a valid date"),
            ({"name": "TV", "serial_number": "x" * 101}, "Serial number must be 100 characters or fewer."),
        )
        for body, message in cases:
            with self.subTest(body=body):
                response = self.request_as(ADMIN, "POST", "/api/appliances", json=body)
                self.assertEqual(response.status_code, 400)
                self.assertIn(message, response.get_json()["error"])

    def test_member_reads_but_cannot_write(self):
        appliance = self.add_appliance()
        path = f"/api/appliances/{appliance['id']}"
        self.assertEqual(self.request_as(MEMBER, "GET", "/api/appliances").status_code, 200)
        self.assertEqual(self.request_as(MEMBER, "GET", path).get_json()["appliance"]["name"], "Fridge")
        for method, url, body in (
            ("POST", "/api/appliances", {"name": "TV"}),
            ("PUT", path, {"name": "TV"}),
            ("DELETE", path, None),
        ):
            with self.subTest(method=method):
                self.assertEqual(self.request_as(MEMBER, method, url, json=body).status_code, 403)

    def test_other_family_cannot_see_or_change_appliances(self):
        appliance = self.add_appliance()
        path = f"/api/appliances/{appliance['id']}"
        self.assertEqual(self.request_as(OUTSIDER, "GET", path).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "PUT", path, json={"name": "Mine"}).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "DELETE", path).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "GET", f"{path}/maintenance").status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "GET", "/api/appliances").get_json()["appliances"], [])

    def test_list_filters_searches_sorts_and_summarises(self):
        self.add_appliance(name="Fridge", brand_model="LG", warranty_end_date=days_from_today(-5))
        washer = self.add_appliance(name="Washer", brand_model="Bosch", warranty_end_date=days_from_today(20),
                                    amc_start_date=days_from_today(-300), amc_end_date=days_from_today(15))
        self.add_appliance(name="Air conditioner", serial_number="AC-777", warranty_end_date=days_from_today(500))
        self.add_appliance(name="Geyser")
        self.add_record(washer["id"], maintenance_date=days_from_today(-2))

        def names(query):
            response = self.request_as(MEMBER, "GET", f"/api/appliances?{query}")
            self.assertEqual(response.status_code, 200, response.get_json())
            return [appliance["name"] for appliance in response.get_json()["appliances"]]

        self.assertEqual(names(""), ["Air conditioner", "Fridge", "Geyser", "Washer"])
        self.assertEqual(names("warranty_status=expired"), ["Fridge"])
        self.assertEqual(names("warranty_status=expiring_soon"), ["Washer"])
        self.assertEqual(names("warranty_status=valid"), ["Air conditioner"])
        self.assertEqual(names("warranty_status=not_available"), ["Geyser"])
        self.assertEqual(names("amc_status=expiring_soon"), ["Washer"])
        self.assertEqual(names("amc_status=not_available&warranty_status=expired"), ["Fridge"])
        self.assertEqual(names("search=bosch"), ["Washer"])
        self.assertEqual(names("search=ac-7"), ["Air conditioner"])
        self.assertEqual(names("sort=warranty_end_date"), ["Fridge", "Washer", "Air conditioner", "Geyser"])
        self.assertEqual(names("sort=warranty_end_date&order=desc&page=1&page_size=2"), ["Air conditioner", "Washer"])

        body = self.request_as(MEMBER, "GET", "/api/appliances?page=1&page_size=2").get_json()
        self.assertEqual(body["pagination"], {"page": 1, "page_size": 2, "total": 4, "total_pages": 2})
        self.assertEqual(
            body["summary"],
            {"total": 4, "warranty_expiring_soon": 1, "amc_expiring_soon": 1, "maintenance_overdue": 1},
        )
        for query in ("warranty_status=soon", "amc_status=active", "sort=notes"):
            with self.subTest(query=query):
                self.assertEqual(self.request_as(MEMBER, "GET", f"/api/appliances?{query}").status_code, 400)

    def test_next_maintenance_is_the_soonest_scheduled_visit(self):
        appliance = self.add_appliance()
        self.add_record(appliance["id"], maintenance_date=days_from_today(40))
        self.add_record(appliance["id"], maintenance_date=days_from_today(12))
        self.add_record(appliance["id"], status="Completed", maintenance_date=days_from_today(-30),
                        completion_date=days_from_today(-30))
        details = self.request_as(MEMBER, "GET", f"/api/appliances/{appliance['id']}").get_json()["appliance"]
        self.assertEqual(details["next_maintenance_date"], days_from_today(12))
        self.assertEqual(details["days_until_next_maintenance"], 12)
        self.assertEqual(details["maintenance_count"], 3)

    def test_renaming_updates_open_task_titles(self):
        appliance = self.add_appliance()
        record = self.add_record(appliance["id"])
        response = self.request_as(ADMIN, "PUT", f"/api/appliances/{appliance['id']}", json={"name": "Kitchen fridge"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.tasks_for(record["id"])[0]["title"], "Service Kitchen fridge")

    def test_delete_takes_history_and_open_tasks_but_keeps_completed_tasks(self):
        appliance = self.add_appliance()
        open_record = self.add_record(appliance["id"])
        done_record = self.add_record(appliance["id"], maintenance_type="Repair", maintenance_date=days_from_today(-3))
        self.request_as(ADMIN, "PATCH", f"/api/maintenance/{done_record['id']}/complete", json={})
        completed_task_id = self.tasks_for(done_record["id"])[0]["id"]

        response = self.request_as(ADMIN, "DELETE", f"/api/appliances/{appliance['id']}")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["deleted_maintenance_count"], 2)
        self.assertEqual(self.db.fetch_all("SELECT id FROM maintenance_records"), [])
        self.assertEqual(self.tasks_for(open_record["id"]), [])
        kept = self.db.fetch_one("SELECT status, maintenance_id FROM tasks WHERE id = %s", (completed_task_id,))
        self.assertEqual(kept["status"], "Completed")
        self.assertIsNone(kept["maintenance_id"])


class MaintenanceRouteTests(ApplianceTestCase):
    def setUp(self):
        super().setUp()
        self.appliance = self.add_appliance()

    def record_path(self, record, action=""):
        return f"/api/maintenance/{record['id']}{action}"

    def test_scheduling_creates_one_task_for_the_appliance_owner(self):
        record = self.add_record(self.appliance["id"], service_provider="CoolCare", contact_number="+91 98765 43210")
        self.assertEqual(record["status"], "Scheduled")
        self.assertEqual(record["display_status"], "Scheduled")
        tasks = self.tasks_for(record["id"])
        self.assertEqual(len(tasks), 1)
        self.assertEqual(tasks[0]["title"], "Service Fridge")
        self.assertEqual(tasks[0]["assigned_to"], ADMIN)
        self.assertEqual(tasks[0]["priority"], "Medium")
        self.assertEqual(tasks[0]["due_date"], days_from_today(10))
        self.assertEqual(tasks[0]["is_auto_generated"], 1)
        self.assertIn("Provider: CoolCare, +91 98765 43210.", tasks[0]["description"])

    def test_past_scheduled_visit_is_overdue_with_high_priority(self):
        record = self.add_record(self.appliance["id"], maintenance_type="Inspection", maintenance_date=days_from_today(-1))
        self.assertEqual(record["status"], "Scheduled")
        self.assertEqual(record["display_status"], "Overdue")
        task = self.tasks_for(record["id"])[0]
        self.assertEqual((task["title"], task["priority"]), ("Inspect Fridge", "High"))

    def test_task_goes_to_an_admin_when_the_owner_has_left(self):
        appliance = self.add_appliance(ADMIN_TWO, name="Microwave")
        self.db.execute("UPDATE users SET family_id = NULL WHERE id = %s", (ADMIN_TWO,))
        record = self.add_record(appliance["id"])
        self.assertEqual(self.tasks_for(record["id"])[0]["assigned_to"], ADMIN)

    def test_logging_a_completed_visit_creates_no_task(self):
        record = self.add_record(
            self.appliance["id"], status="Completed", maintenance_type="Repair",
            maintenance_date=days_from_today(-7), completion_date=days_from_today(-6), cost="1500.5",
        )
        self.assertEqual((record["status"], record["completion_date"], record["cost"]),
                         ("Completed", days_from_today(-6), 1500.5))
        self.assertEqual(self.tasks_for(record["id"]), [])

    def test_invalid_records_are_rejected(self):
        path = f"/api/appliances/{self.appliance['id']}/maintenance"
        base = {"maintenance_type": "Repair", "maintenance_date": days_from_today(3)}
        cases = (
            ({**base, "maintenance_type": "Cleaning"}, "Maintenance type must be one of"),
            ({"maintenance_type": "Repair"}, "Maintenance date is required."),
            ({**base, "cost": -1}, "Cost must be zero or more."),
            ({**base, "cost": "12.345"}, "Cost can have at most two decimal places."),
            ({**base, "cost": "abc"}, "Cost must be a number."),
            ({**base, "cost": True}, "Cost must be a number."),
            ({**base, "cost": 100000000}, "Cost must be at most"),
            ({**base, "contact_number": "call me"}, "Enter a valid contact phone number."),
            ({**base, "status": "Cancelled"}, "Status must be one of"),
            ({**base, "status": "Completed", "completion_date": days_from_today(1)},
             "Completion date cannot be in the future."),
        )
        for body, message in cases:
            with self.subTest(body=body):
                response = self.request_as(ADMIN, "POST", path, json=body)
                self.assertEqual(response.status_code, 400)
                self.assertIn(message, response.get_json()["error"])
        self.assertEqual(self.db.fetch_all("SELECT id FROM maintenance_records"), [])

    def test_editing_reschedules_the_same_task(self):
        record = self.add_record(self.appliance["id"])
        response = self.request_as(ADMIN, "PUT", self.record_path(record), json={
            "maintenance_type": "Repair", "maintenance_date": days_from_today(4), "cost": 800,
        })
        self.assertEqual(response.status_code, 200, response.get_json())
        self.assertEqual(response.get_json()["maintenance_record"]["cost"], 800.0)
        tasks = self.tasks_for(record["id"])
        self.assertEqual(len(tasks), 1)
        self.assertEqual((tasks[0]["title"], tasks[0]["due_date"]), ("Repair Fridge", days_from_today(4)))

    def test_completing_records_what_happened_and_completes_the_task(self):
        record = self.add_record(self.appliance["id"], service_provider="Planned Co")
        response = self.request_as(ADMIN, "PATCH", self.record_path(record, "/complete"), json={
            "completion_date": days_from_today(0), "cost": "1500.50", "service_provider": "CoolCare",
            "contact_number": "080 2222 3333", "notes": "Gas refilled",
        })
        self.assertEqual(response.status_code, 200, response.get_json())
        done = response.get_json()["maintenance_record"]
        self.assertEqual((done["status"], done["display_status"]), ("Completed", "Completed"))
        self.assertEqual((done["cost"], done["service_provider"], done["notes"]), (1500.5, "CoolCare", "Gas refilled"))
        self.assertEqual(self.tasks_for(record["id"])[0]["status"], "Completed")

        for action in ("/complete", "/cancel"):
            with self.subTest(action=action):
                again = self.request_as(ADMIN, "PATCH", self.record_path(record, action), json={})
                self.assertEqual(again.status_code, 409)

    def test_completion_date_defaults_to_today(self):
        record = self.add_record(self.appliance["id"])
        done = self.request_as(ADMIN, "PATCH", self.record_path(record, "/complete"), json={}).get_json()
        self.assertEqual(done["maintenance_record"]["completion_date"], days_from_today(0))

    def test_completed_record_can_correct_its_details(self):
        record = self.add_record(self.appliance["id"], status="Completed", maintenance_date=days_from_today(-9),
                                 completion_date=days_from_today(-9))
        response = self.request_as(ADMIN, "PUT", self.record_path(record), json={
            "maintenance_type": "Routine service", "maintenance_date": days_from_today(-9),
            "completion_date": days_from_today(-8), "cost": "999",
        })
        updated = response.get_json()["maintenance_record"]
        self.assertEqual((updated["status"], updated["completion_date"], updated["cost"]),
                         ("Completed", days_from_today(-8), 999.0))
        self.assertEqual(self.tasks_for(record["id"]), [])

    def test_cancelling_removes_the_open_task_and_locks_the_record(self):
        record = self.add_record(self.appliance["id"])
        response = self.request_as(ADMIN, "PATCH", self.record_path(record, "/cancel"))
        self.assertEqual(response.get_json()["maintenance_record"]["status"], "Cancelled")
        self.assertEqual(self.tasks_for(record["id"]), [])
        edit = self.request_as(ADMIN, "PUT", self.record_path(record), json={
            "maintenance_type": "Repair", "maintenance_date": days_from_today(5),
        })
        self.assertEqual(edit.status_code, 409)
        self.assertEqual(edit.get_json()["error"], "Cancelled maintenance can't be edited.")

    def test_task_completed_from_tasks_is_left_alone(self):
        record = self.add_record(self.appliance["id"])
        self.db.execute("UPDATE tasks SET status = 'Completed' WHERE maintenance_id = %s", (record["id"],))
        self.request_as(ADMIN, "PUT", self.record_path(record), json={
            "maintenance_type": "Routine service", "maintenance_date": days_from_today(20),
        })
        tasks = self.tasks_for(record["id"])
        self.assertEqual([(task["status"], task["due_date"]) for task in tasks], [("Completed", days_from_today(10))])

    def test_deleting_a_record_keeps_completed_task_history(self):
        record = self.add_record(self.appliance["id"])
        self.request_as(ADMIN, "PATCH", self.record_path(record, "/complete"), json={})
        task_id = self.tasks_for(record["id"])[0]["id"]

        self.assertEqual(self.request_as(ADMIN, "DELETE", self.record_path(record)).status_code, 200)
        self.assertIsNone(self.db.fetch_one("SELECT id FROM maintenance_records WHERE id = %s", (record["id"],)))
        self.assertIsNone(self.db.fetch_one("SELECT maintenance_id FROM tasks WHERE id = %s", (task_id,))["maintenance_id"])
        self.assertEqual(self.request_as(ADMIN, "DELETE", self.record_path(record)).status_code, 404)

    def test_list_filters_and_pages_newest_first(self):
        appliance_id = self.appliance["id"]
        self.add_record(appliance_id, maintenance_date=days_from_today(30))
        self.add_record(appliance_id, maintenance_type="Repair", maintenance_date=days_from_today(-2))
        cancelled = self.add_record(appliance_id, maintenance_type="Inspection", maintenance_date=days_from_today(5))
        self.request_as(ADMIN, "PATCH", self.record_path(cancelled, "/cancel"))
        self.add_record(appliance_id, status="Completed", maintenance_date=days_from_today(-60),
                        completion_date=days_from_today(-60))

        def statuses(query):
            response = self.request_as(MEMBER, "GET", f"/api/appliances/{appliance_id}/maintenance?{query}")
            self.assertEqual(response.status_code, 200, response.get_json())
            return [record["display_status"] for record in response.get_json()["maintenance_records"]]

        self.assertEqual(statuses(""), ["Scheduled", "Cancelled", "Overdue", "Completed"])
        self.assertEqual(statuses("status=Scheduled"), ["Scheduled"])
        self.assertEqual(statuses("status=Overdue"), ["Overdue"])
        self.assertEqual(statuses("status=Completed"), ["Completed"])
        self.assertEqual(statuses("status=Cancelled"), ["Cancelled"])
        self.assertEqual(statuses("maintenance_type=Repair"), ["Overdue"])
        self.assertEqual(statuses("order=asc&page=1&page_size=2"), ["Completed", "Overdue"])
        for query in ("status=Done", "maintenance_type=Cleaning"):
            with self.subTest(query=query):
                response = self.request_as(MEMBER, "GET", f"/api/appliances/{appliance_id}/maintenance?{query}")
                self.assertEqual(response.status_code, 400)

    def test_member_cannot_write_maintenance(self):
        record = self.add_record(self.appliance["id"])
        for method, path, body in (
            ("POST", f"/api/appliances/{self.appliance['id']}/maintenance",
             {"maintenance_type": "Repair", "maintenance_date": days_from_today(1)}),
            ("PUT", self.record_path(record), {"maintenance_type": "Repair", "maintenance_date": days_from_today(1)}),
            ("PATCH", self.record_path(record, "/complete"), {}),
            ("PATCH", self.record_path(record, "/cancel"), None),
            ("DELETE", self.record_path(record), None),
        ):
            with self.subTest(method=method, path=path):
                self.assertEqual(self.request_as(MEMBER, method, path, json=body).status_code, 403)

    def test_other_family_records_are_not_found(self):
        record = self.add_record(self.appliance["id"])
        body = {"maintenance_type": "Repair", "maintenance_date": days_from_today(1)}
        self.assertEqual(self.request_as(OUTSIDER, "PUT", self.record_path(record), json=body).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "PATCH", self.record_path(record, "/complete"), json={}).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "PATCH", self.record_path(record, "/cancel")).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "DELETE", self.record_path(record)).status_code, 404)
        self.assertEqual(
            self.request_as(OUTSIDER, "POST", f"/api/appliances/{self.appliance['id']}/maintenance", json=body).status_code,
            404,
        )


if __name__ == "__main__":
    unittest.main()
