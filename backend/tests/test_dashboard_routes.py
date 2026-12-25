import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from routes.appliance_routes import appliances_bp
from routes.dashboard_routes import dashboard_bp
from routes.task_routes import tasks_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, LONER = 1, 2, 3, 4
FAMILY = 10


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class DashboardRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) VALUES (%s, 'Sharma', 'FAM-10', %s)", (FAMILY, ADMIN)
        )
        for user_id, name, role, family_id in (
            (ADMIN, "Asha Sharma", "Family admin", FAMILY),
            (MEMBER_ONE, "Ravi Sharma", "Member", FAMILY),
            (MEMBER_TWO, "Meera Sharma", "Member", FAMILY),
            (LONER, "No Family", "Member", None),
        ):
            self.db.execute(
                "INSERT INTO users (id, full_name, email, password_hash, is_verified, family_id, role) "
                "VALUES (%s, %s, %s, 'unused', 1, %s, %s)",
                (user_id, name, f"user{user_id}@example.com", family_id, role),
            )

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        for blueprint in (dashboard_bp, tasks_bp, appliances_bp):
            self.app.register_blueprint(blueprint)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            *(
                patch(f"models.{model}.get_db", return_value=self.db)
                for model in ("dashboard_model", "calendar_model", "task_model", "appliance_model")
            ),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, path, *, authenticated=True):
        self.active_user_id = user_id
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.get(path, headers=headers)

    def dashboard(self, user_id=ADMIN):
        response = self.request_as(user_id, "/api/dashboard")
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()

    def insert(self, table, **columns):
        return self.db.execute(
            f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({', '.join(['%s'] * len(columns))})",
            tuple(columns.values()),
        )

    def add_task(self, title, *, due_in=None, assigned_to=MEMBER_ONE, created_by=ADMIN, status="Pending", priority="Medium"):
        return self.insert(
            "tasks", family_id=FAMILY, title=title, assigned_to=assigned_to, created_by=created_by, status=status,
            priority=priority, due_date=None if due_in is None else days_from_today(due_in),
        )

    def add_appliance(self, name, *visits):
        appliance_id = self.insert("appliances", family_id=FAMILY, name=name, created_by=ADMIN)
        for due_in, status in visits:
            self.insert(
                "maintenance_records", appliance_id=appliance_id, maintenance_type="Routine service",
                maintenance_date=days_from_today(due_in), status=status, created_by=ADMIN,
            )
        return appliance_id

    def test_counts_match_the_lists_their_cards_open(self):
        for title, expiry in (("Passport", 10), ("Licence", 100), ("PUC", -2)):
            self.insert("documents", family_id=FAMILY, title=title, category="ID Card", expiry_date=days_from_today(expiry), created_by=ADMIN)
        self.add_task("Overdue bill", due_in=-1)
        self.add_task("Water plants", due_in=3)
        self.add_task("Done already", status="Completed")
        self.add_task("Meera's chore", assigned_to=MEMBER_TWO)
        self.add_appliance("AC", (10, "Scheduled"))
        self.add_appliance("Fridge", (40, "Scheduled"))
        self.add_appliance("Geyser", (-3, "Scheduled"), (20, "Completed"))
        self.add_appliance("Fan", (5, "Completed"))
        for status in ("Pending", "Pending", "Approved"):
            self.insert("purchase_requests", family_id=FAMILY, item_name="Item", status=status, requested_by=MEMBER_ONE)

        counts = self.dashboard()["counts"]

        self.assertEqual(
            counts,
            {"members": 3, "documents_expiring": 1, "open_tasks": 3, "overdue_tasks": 1, "appliances_service_due": 2, "pending_purchases": 2},
        )
        open_list = self.request_as(ADMIN, "/api/tasks?status=Open&page=1").get_json()
        self.assertEqual(open_list["pagination"]["total"], counts["open_tasks"])
        service_due = self.request_as(ADMIN, "/api/appliances?service=due").get_json()["appliances"]
        self.assertEqual(sorted(item["name"] for item in service_due), ["AC", "Geyser"])
        self.assertEqual(self.request_as(ADMIN, "/api/appliances?service=soon").status_code, 400)

        # Members count only the tasks they can see.
        member_counts = self.dashboard(MEMBER_ONE)["counts"]
        self.assertEqual((member_counts["open_tasks"], member_counts["overdue_tasks"]), (2, 1))

    def test_agenda_counts_today_only(self):
        today = date.today()
        self.insert("events", family_id=FAMILY, title="Puja", event_date=today.isoformat(), created_by=ADMIN)
        self.insert(
            "events", family_id=FAMILY, title="Asha's birthday", event_date=f"2000-{today:%m-%d}",
            is_recurring_yearly=1, created_by=ADMIN,
        )
        self.insert("events", family_id=FAMILY, title="Tomorrow's dinner", event_date=days_from_today(1), created_by=ADMIN)
        self.add_task("Pay bill", due_in=0)
        self.add_task("Already paid", due_in=0, status="Completed")
        self.add_task("Meera's errand", due_in=0, assigned_to=MEMBER_TWO)

        self.assertEqual(self.dashboard()["agenda"], {"events_today": 2, "tasks_due_today": 2})
        self.assertEqual(self.dashboard(MEMBER_ONE)["agenda"], {"events_today": 2, "tasks_due_today": 1})

    def test_upcoming_lists_the_next_30_days_with_a_total(self):
        for day in range(1, 9):
            self.insert("events", family_id=FAMILY, title=f"Event {day}", event_date=days_from_today(day), created_by=ADMIN)
        self.insert("events", family_id=FAMILY, title="Too far", event_date=days_from_today(31), created_by=ADMIN)

        upcoming = self.dashboard()["upcoming"]

        self.assertEqual(upcoming["total"], 8)
        self.assertEqual([item["title"] for item in upcoming["items"]], [f"Event {day}" for day in range(1, 7)])
        self.assertEqual(upcoming["items"][0]["type"], "event")

    def test_my_tasks_are_my_open_ones_soonest_first(self):
        self.add_task("No date, low", priority="Low")
        self.add_task("No date, high", priority="High")
        self.add_task("In five days", due_in=5)
        self.add_task("In two days", due_in=2)
        self.add_task("Finished", due_in=1, status="Completed")
        self.add_task("Not mine", due_in=1, assigned_to=MEMBER_TWO)

        my_tasks = self.dashboard(MEMBER_ONE)["my_tasks"]

        self.assertEqual(my_tasks["total"], 4)
        self.assertEqual(
            [task["title"] for task in my_tasks["tasks"]], ["In two days", "In five days", "No date, high", "No date, low"]
        )

    def test_recent_activity_is_newest_first_and_respects_task_visibility(self):
        def minutes_ago(minutes):
            return self.db.fetch_one("SELECT datetime('now', %s) AS at", (f"-{minutes} minutes",))["at"]

        self.insert("documents", family_id=FAMILY, title="Car insurance", category="Insurance", created_by=ADMIN, created_at=minutes_ago(9))
        purchase_id = self.insert(
            "purchase_requests", family_id=FAMILY, item_name="Air fryer", status="Approved", requested_by=MEMBER_ONE,
            handled_by=ADMIN, created_at=minutes_ago(8), handled_at=minutes_ago(7),
        )
        appliance_id = self.add_appliance("AC")
        self.db.execute("UPDATE appliances SET created_at = %s WHERE id = %s", (minutes_ago(6), appliance_id))
        self.insert(
            "maintenance_records", appliance_id=appliance_id, maintenance_type="Repair", maintenance_date=days_from_today(2),
            created_by=ADMIN, created_at=minutes_ago(5),
        )
        self.insert("events", family_id=FAMILY, title="Diwali dinner", event_date=days_from_today(4), created_by=ADMIN, created_at=minutes_ago(4))
        task_id = self.add_task("Pay bill")
        self.db.execute(
            "UPDATE tasks SET created_at = %s, status = 'Completed', completed_at = %s, completed_by = %s WHERE id = %s",
            (minutes_ago(3), minutes_ago(2), MEMBER_ONE, task_id),
        )
        meera_task = self.add_task("Meera's chore", assigned_to=MEMBER_TWO)
        self.db.execute("UPDATE tasks SET created_at = %s WHERE id = %s", (minutes_ago(1), meera_task))

        activity = self.dashboard()["recent_activity"]

        expected = [
            "Asha Sharma added the task “Meera's chore”",
            "Ravi Sharma completed “Pay bill”",
            "Asha Sharma added the task “Pay bill”",
            "Asha Sharma added the event “Diwali dinner”",
            "Asha Sharma added a repair visit for “AC”",
            "Asha Sharma added the appliance “AC”",
            "Asha Sharma approved “Air fryer”",
            "Ravi Sharma asked for “Air fryer”",
            "Asha Sharma added the document “Car insurance”",
        ]
        self.assertEqual([item["summary"] for item in activity], expected)
        self.assertEqual((activity[4]["type"], activity[4]["reference_id"]), ("maintenance", appliance_id))
        self.assertTrue(activity[0]["at"].endswith("Z"))

        # Ravi doesn't see a task that is neither his nor added by him.
        member_activity = [item["summary"] for item in self.dashboard(MEMBER_ONE)["recent_activity"]]
        self.assertEqual(member_activity, expected[1:])
        purchase_items = [item for item in self.dashboard(MEMBER_ONE)["recent_activity"] if item["type"] == "purchase"]
        self.assertEqual({item["reference_id"] for item in purchase_items}, {purchase_id})

        # A completer whose account is gone leaves no name, so the sentence names no one.
        self.db.execute("UPDATE tasks SET completed_by = NULL WHERE id = %s", (task_id,))
        self.assertIn("“Pay bill” was completed", [item["summary"] for item in self.dashboard()["recent_activity"]])

    def test_recent_activity_sends_the_newest_twenty(self):
        for index in range(25):
            self.insert("events", family_id=FAMILY, title=f"Event {index}", event_date=days_from_today(1), created_by=ADMIN)
        self.assertEqual(len(self.dashboard()["recent_activity"]), 20)

    def test_requires_sign_in_and_a_family(self):
        self.assertEqual(self.request_as(ADMIN, "/api/dashboard", authenticated=False).status_code, 401)
        self.assertEqual(self.request_as(LONER, "/api/dashboard").status_code, 403)


if __name__ == "__main__":
    unittest.main()
