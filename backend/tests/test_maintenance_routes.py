import sqlite3
import unittest
from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch

from config.db import DBConnection, _ensure_sqlite_maintenance_schema, _init_sqlite_tables
from models import appliance_model, maintenance_model, task_model
from routes.maintenance_routes import (
    _normalize_cost,
    _validate_cost,
    _validate_record_payload,
    add_appliance_maintenance,
    finish_maintenance,
)
from routes.task_routes import change_task_status
from models.task_model import create_task


class FakeDB:
    def __init__(self, linked_maintenance=None):
        self.linked_maintenance = linked_maintenance
        self.executed = []

    def fetch_one(self, sql, params=()):
        if "FROM maintenance_records" in sql:
            return self.linked_maintenance
        if "SELECT * FROM tasks" in sql:
            return {"id": 8, "maintenance_id": None}
        return None

    def execute(self, sql, params=()):
        self.executed.append((sql, params))
        return 8

    def close(self):
        pass


class MaintenancePayloadValidationTests(unittest.TestCase):
    def test_create_requires_iso_maintenance_date(self):
        self.assertEqual(
            _validate_record_payload(
                {"maintenance_type": "Repair", "maintenance_date": "2026-03-15"},
                is_create=True,
            ),
            None,
        )
        self.assertEqual(
            _validate_record_payload(
                {"maintenance_type": "Repair", "maintenance_date": "15/03/2026"},
                is_create=True,
            ),
            "Maintenance date must be in YYYY-MM-DD format.",
        )

    def test_rejects_unknown_maintenance_type(self):
        self.assertEqual(
            _validate_record_payload(
                {
                    "maintenance_type": "Cleaning",
                    "maintenance_date": "2026-03-15",
                },
                is_create=True,
            ),
            "Invalid maintenance type.",
        )

    def test_cost_must_be_non_negative_numeric(self):
        self.assertIsNone(_validate_cost("1250.50"))
        self.assertIsNone(_validate_cost("0"))
        self.assertIsNone(_validate_cost("1.230"))
        self.assertEqual(_validate_cost("-1"), "Cost must be a non-negative number.")
        self.assertEqual(_validate_cost("unknown"), "Cost must be a valid number.")
        self.assertEqual(_validate_cost("1.234"), "Cost must fit DECIMAL(10, 2).")

    def test_generic_task_keeps_nullable_maintenance_link_empty(self):
        db = FakeDB()
        with patch("models.task_model.get_db", return_value=db):
            task = create_task(3, 5, {"title": "Wash dishes"})

        self.assertEqual(task["maintenance_id"], None)
        insert_sql, insert_params = db.executed[0]
        self.assertIn("maintenance_id", insert_sql)
        self.assertIsNone(insert_params[-1])

    def test_linked_task_requires_maintenance_in_same_family(self):
        db = FakeDB()
        with patch("models.task_model.get_db", return_value=db):
            with self.assertRaisesRegex(ValueError, "does not belong to this family"):
                create_task(3, 5, {"title": "Service appliance"}, maintenance_id=41)

        self.assertEqual(db.executed, [])


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class MaintenancePersistenceTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) "
            "VALUES (%s, %s, %s, %s)",
            (3, "Test Family", "FAM-TEST3", 5),
        )
        self.db.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, family_id, role)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (5, "Test User", "test5@example.com", "unused", 3, "Family admin"),
        )
        self.appliance_id = self.add_appliance()
        self.patches = [
            patch("models.maintenance_model.get_db", return_value=self.db),
            patch("models.task_model.get_db", return_value=self.db),
            patch("models.appliance_model.get_db", return_value=self.db),
        ]
        for patcher in self.patches:
            patcher.start()

    def tearDown(self):
        for patcher in self.patches:
            patcher.stop()
        self.db.conn.close()

    def add_appliance(self, next_service_date=None, interval=None):
        return self.db.execute(
            """
            INSERT INTO appliances (
                family_id, name, created_by, next_service_date,
                service_interval_days
            )
            VALUES (%s, %s, %s, %s, %s)
            """,
            (3, "Dishwasher", 5, next_service_date, interval),
        )

    def record(self, maintenance_id):
        return self.db.fetch_one(
            "SELECT * FROM maintenance_records WHERE id = %s",
            (maintenance_id,),
        )

    def linked_tasks(self, maintenance_id):
        return self.db.fetch_all(
            "SELECT * FROM tasks WHERE maintenance_id = %s",
            (maintenance_id,),
        )

    def test_sqlite_persists_cost_for_create_edit_and_completion(self):
        payload = {
            "maintenance_type": "Repair",
            "maintenance_date": (date.today() + timedelta(days=60)).isoformat(),
            "cost": "1250.50",
        }
        _normalize_cost(payload)
        record = maintenance_model.create_maintenance_record(
            3, self.appliance_id, 5, payload
        )
        self.assertEqual(record["cost"], 1250.5)

        edit_payload = {"cost": "90.25"}
        _normalize_cost(edit_payload)
        updated = maintenance_model.update_maintenance_record(
            3, record["id"], edit_payload
        )
        self.assertEqual(updated["cost"], 90.25)

        completion_payload = {"cost": "88.75"}
        _normalize_cost(completion_payload)
        completed = maintenance_model.complete_maintenance_record(
            3, record["id"], 5, completion_payload
        )
        self.assertEqual(completed["cost"], 88.75)
        self.assertEqual(self.record(record["id"])["cost"], 88.75)

    def test_automatic_record_and_linked_task_creation_are_idempotent(self):
        service_date = date.today().isoformat()
        self.db.execute(
            "UPDATE appliances SET next_service_date = %s WHERE id = %s",
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )

        first = maintenance_model.ensure_automatic_service_record(3, 5, appliance)
        second = maintenance_model.ensure_automatic_service_record(3, 5, appliance)

        self.assertEqual(first["id"], second["id"])
        self.assertEqual(first["source"], "automatic")
        self.assertEqual(len(self.linked_tasks(first["id"])), 1)

    def test_due_task_is_created_when_schedule_enters_30_day_window(self):
        service_date = (date.today() + timedelta(days=31)).isoformat()
        self.db.execute(
            "UPDATE appliances SET next_service_date = %s WHERE id = %s",
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )
        scheduled = maintenance_model.ensure_automatic_service_record(3, 5, appliance)
        self.assertEqual(self.linked_tasks(scheduled["id"]), [])

        due_date = (date.today() + timedelta(days=30)).isoformat()
        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": due_date}
        )
        self.assertEqual(len(self.linked_tasks(scheduled["id"])), 1)

    def test_clearing_service_date_cancels_only_open_automatic_schedule(self):
        service_date = date.today().isoformat()
        self.db.execute(
            "UPDATE appliances SET next_service_date = %s WHERE id = %s",
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )
        scheduled = maintenance_model.ensure_automatic_service_record(3, 5, appliance)
        manual = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": service_date,
            },
        )
        manual = maintenance_model.complete_maintenance_record(
            3,
            manual["id"],
            5,
            {
                "completion_date": service_date,
                "cost": Decimal("12.50"),
                "service_provider": "Completed history provider",
                "notes": "Completed history notes",
            },
        )
        manual_scheduled = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": (
                    date.today() + timedelta(days=60)
                ).isoformat(),
            },
        )

        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": ""}
        )

        self.assertEqual(self.record(scheduled["id"])["status"], "Cancelled")
        self.assertEqual(self.linked_tasks(scheduled["id"]), [])
        self.assertEqual(self.record(manual["id"])["status"], "Completed")
        self.assertEqual(
            self.record(manual["id"])["service_provider"],
            "Completed history provider",
        )
        self.assertEqual(
            self.record(manual["id"])["notes"], "Completed history notes"
        )
        self.assertEqual(self.record(manual_scheduled["id"])["status"], "Scheduled")

        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": service_date}
        )
        reactivated = self.record(scheduled["id"])
        self.assertEqual(reactivated["status"], "Scheduled")
        reactivated_task = self.linked_tasks(scheduled["id"])[0]
        self.db.execute(
            "UPDATE tasks SET status = 'In Progress' WHERE id = %s",
            (reactivated_task["id"],),
        )
        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": ""}
        )
        in_progress_task = self.db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s",
            (reactivated_task["id"],),
        )
        self.assertEqual(in_progress_task["status"], "In Progress")
        self.assertIsNone(in_progress_task["maintenance_id"])
        self.assertEqual(self.record(scheduled["id"])["status"], "Cancelled")

        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": service_date}
        )
        linked_again = self.linked_tasks(scheduled["id"])[0]
        self.assertEqual(linked_again["id"], reactivated_task["id"])
        self.db.execute(
            "UPDATE tasks SET status = 'Completed' WHERE id = %s",
            (reactivated_task["id"],),
        )
        appliance_model.update_appliance(
            3, self.appliance_id, 5, {"next_service_date": ""}
        )
        completed_task = self.db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s",
            (reactivated_task["id"],),
        )
        self.assertEqual(completed_task["status"], "Completed")
        self.assertIsNone(completed_task["maintenance_id"])
        self.assertEqual(self.record(scheduled["id"])["status"], "Cancelled")

    def test_completion_updates_record_task_and_next_service_together(self):
        service_date = date.today().isoformat()
        self.db.execute(
            """
            UPDATE appliances
            SET next_service_date = %s, service_interval_days = 14
            WHERE id = %s
            """,
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )
        scheduled = maintenance_model.ensure_automatic_service_record(3, 5, appliance)

        completed = maintenance_model.complete_maintenance_record(
            3,
            scheduled["id"],
            5,
            {
                "completion_date": service_date,
                "cost": Decimal("41.20"),
            },
        )

        self.assertEqual(completed["status"], "Completed")
        self.assertEqual(completed["cost"], 41.2)
        self.assertEqual(self.linked_tasks(scheduled["id"])[0]["status"], "Completed")
        expected_next_date = (date.today() + timedelta(days=14)).isoformat()
        appliance_after = self.db.fetch_one(
            "SELECT next_service_date FROM appliances WHERE id = %s",
            (self.appliance_id,),
        )
        self.assertEqual(appliance_after["next_service_date"], expected_next_date)
        next_record = self.db.fetch_one(
            """
            SELECT * FROM maintenance_records
            WHERE appliance_id = %s AND source = 'automatic'
              AND status = 'Scheduled' AND maintenance_date = %s
            """,
            (self.appliance_id, expected_next_date),
        )
        self.assertIsNotNone(next_record)

    def test_past_scheduled_maintenance_stays_incomplete_and_displays_overdue(self):
        past_date = (date.today() - timedelta(days=1)).isoformat()
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Scheduled",
                "maintenance_date": past_date,
                "status": "Completed",
                "completion_date": past_date,
            },
        )

        maintenance_model.ensure_due_maintenance_tasks(3)

        stored = self.record(record["id"])
        displayed = maintenance_model._serialize_record(dict(stored))
        self.assertEqual(stored["status"], "Scheduled")
        self.assertIsNone(stored["completion_date"])
        self.assertEqual(displayed["status"], "Scheduled")
        self.assertEqual(displayed["display_status"], "Overdue")
        self.assertEqual(len(self.linked_tasks(record["id"])), 1)

    def test_future_scheduled_maintenance_remains_scheduled(self):
        future_date = (date.today() + timedelta(days=60)).isoformat()
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Scheduled",
                "maintenance_date": future_date,
            },
        )

        maintenance_model.ensure_due_maintenance_tasks(3)

        displayed = maintenance_model._serialize_record(dict(self.record(record["id"])))
        self.assertEqual(displayed["status"], "Scheduled")
        self.assertEqual(displayed["display_status"], "Scheduled")
        self.assertEqual(self.linked_tasks(record["id"]), [])

    def test_explicit_completion_endpoint_is_required_to_complete_record(self):
        service_date = (date.today() - timedelta(days=2)).isoformat()
        self.db.execute(
            "UPDATE appliances SET technician_name = %s WHERE id = %s",
            ("Appliance technician", self.appliance_id),
        )
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": service_date,
                "status": "Completed",
                "completion_date": service_date,
                "cost": Decimal("23.45"),
                "service_provider": "Service technician",
                "notes": "Repair notes",
            },
        )
        self.assertEqual(self.record(record["id"])["status"], "Scheduled")

        from flask import Flask, g

        app = Flask(__name__)
        with app.test_request_context(
            f"/api/maintenance/{record['id']}/complete",
            method="PATCH",
            json={
                "completion_date": date.today().isoformat(),
                "cost": "23.45",
                "service_provider": "Service technician",
                "notes": "Repair notes",
            },
        ):
            g.current_user = {
                "family_id": 3,
                "id": 5,
                "role": "Family admin",
            }
            response = finish_maintenance.__wrapped__(record["id"])

        self.assertEqual(response.status_code, 200)
        completed = response.get_json()["maintenance_record"]
        self.assertEqual(completed["status"], "Completed")
        self.assertEqual(completed["maintenance_date"], service_date)
        self.assertEqual(completed["cost"], 23.45)
        self.assertEqual(completed["service_provider"], "Service technician")
        self.assertEqual(completed["notes"], "Repair notes")
        appliance = self.db.fetch_one(
            "SELECT technician_name FROM appliances WHERE id = %s",
            (self.appliance_id,),
        )
        self.assertEqual(appliance["technician_name"], "Appliance technician")

    def test_due_task_reconciliation_does_not_change_completed_history(self):
        service_date = (date.today() - timedelta(days=3)).isoformat()
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Scheduled",
                "maintenance_date": service_date,
            },
        )
        completed = maintenance_model.complete_maintenance_record(
            3,
            record["id"],
            5,
            {
                "completion_date": date.today().isoformat(),
                "cost": Decimal("52.75"),
                "service_provider": "Historical provider",
                "notes": "Completed before reconciliation",
            },
        )

        maintenance_model.ensure_due_maintenance_tasks(3)

        stored = self.record(record["id"])
        self.assertEqual(stored["status"], "Completed")
        self.assertEqual(stored["maintenance_date"], service_date)
        self.assertEqual(stored["completion_date"], date.today().isoformat())
        self.assertEqual(stored["cost"], 52.75)
        self.assertEqual(stored["service_provider"], "Historical provider")
        self.assertEqual(stored["notes"], "Completed before reconciliation")
        self.assertEqual(completed["status"], "Completed")

    def test_generic_task_completion_does_not_change_maintenance_records(self):
        task = create_task(3, 5, {"title": "Wash dishes"})
        from flask import Flask, g

        app = Flask(__name__)
        with app.test_request_context(
            f"/api/tasks/{task['id']}/status",
            method="PATCH",
            json={"status": "Completed"},
        ):
            g.current_user = {
                "family_id": 3,
                "id": 5,
                "role": "Family admin",
            }
            response = change_task_status.__wrapped__(task["id"])

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["status"], "Completed")
        self.assertIsNone(response.get_json()["task"]["maintenance_id"])
        self.assertEqual(
            self.db.fetch_one("SELECT COUNT(*) AS count FROM maintenance_records")[
                "count"
            ],
            0,
        )

    def test_completing_linked_task_does_not_complete_maintenance_record(self):
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": (
                    date.today() + timedelta(days=60)
                ).isoformat(),
            },
        )
        task = create_task(
            3,
            5,
            {"title": "Repair dishwasher"},
            maintenance_id=record["id"],
        )

        from flask import Flask, g

        app = Flask(__name__)
        with app.test_request_context(
            f"/api/tasks/{task['id']}/status",
            method="PATCH",
            json={"status": "Completed"},
        ):
            g.current_user = {
                "family_id": 3,
                "id": 5,
                "role": "Family admin",
            }
            response = change_task_status.__wrapped__(task["id"])

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["status"], "Completed")
        self.assertEqual(self.record(record["id"])["status"], "Scheduled")

    def test_maintenance_completion_preserves_history_when_linked_task_completed(self):
        service_date = date.today().isoformat()
        record = maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": (date.today() + timedelta(days=60)).isoformat(),
                "cost": Decimal("41.20"),
                "service_provider": "Original technician",
                "notes": "Original service notes",
            },
        )
        task = create_task(
            3,
            5,
            {"title": "Repair dishwasher", "status": "Completed"},
            maintenance_id=record["id"],
        )

        self.db.execute(
            "UPDATE maintenance_records SET maintenance_date = %s WHERE id = %s",
            (service_date, record["id"]),
        )
        maintenance_model.ensure_due_maintenance_tasks(3)
        self.assertEqual(self.record(record["id"])["status"], "Scheduled")
        self.assertEqual(len(self.linked_tasks(record["id"])), 1)

        from flask import Flask, g

        app = Flask(__name__)
        with app.test_request_context(
            f"/api/maintenance/{record['id']}/complete",
            method="PATCH",
            json={"completion_date": service_date},
        ):
            g.current_user = {
                "family_id": 3,
                "id": 5,
                "role": "Family admin",
            }
            with patch(
                "models.maintenance_model.update_task",
                side_effect=AssertionError(
                    "Already-completed reminder tasks must not be rewritten."
                ),
            ):
                response = finish_maintenance.__wrapped__(record["id"])

        completed = response.get_json()["maintenance_record"]
        self.assertEqual(response.status_code, 200)
        self.assertEqual(completed["status"], "Completed")
        self.assertEqual(completed["maintenance_date"], service_date)
        self.assertEqual(completed["cost"], 41.2)
        self.assertEqual(completed["service_provider"], "Original technician")
        self.assertEqual(completed["notes"], "Original service notes")
        self.assertEqual(self.record(record["id"])["id"], record["id"])
        linked_tasks = self.linked_tasks(record["id"])
        self.assertEqual(len(linked_tasks), 1)
        self.assertEqual(linked_tasks[0]["id"], task["id"])
        self.assertEqual(linked_tasks[0]["status"], "Completed")

    def test_completion_rolls_back_record_appliance_and_task_on_failure(self):
        service_date = date.today().isoformat()
        self.db.execute(
            """
            UPDATE appliances
            SET next_service_date = %s, service_interval_days = 14
            WHERE id = %s
            """,
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )
        scheduled = maintenance_model.ensure_automatic_service_record(3, 5, appliance)

        with patch(
            "models.maintenance_model.update_task",
            side_effect=RuntimeError("task update failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "task update failed"):
                maintenance_model.complete_maintenance_record(
                    3, scheduled["id"], 5, {"completion_date": service_date}
                )

        self.assertEqual(self.record(scheduled["id"])["status"], "Scheduled")
        self.assertEqual(self.linked_tasks(scheduled["id"])[0]["status"], "Pending")
        appliance_after = self.db.fetch_one(
            "SELECT next_service_date FROM appliances WHERE id = %s",
            (self.appliance_id,),
        )
        self.assertEqual(appliance_after["next_service_date"], service_date)

    def test_failed_schedule_cancellation_rolls_back_appliance_date(self):
        service_date = date.today().isoformat()
        self.db.execute(
            "UPDATE appliances SET next_service_date = %s WHERE id = %s",
            (service_date, self.appliance_id),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s", (self.appliance_id,)
        )
        scheduled = maintenance_model.ensure_automatic_service_record(3, 5, appliance)

        with patch(
            "models.appliance_model.ensure_automatic_service_record",
            side_effect=RuntimeError("schedule cancellation failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "schedule cancellation failed"):
                appliance_model.update_appliance(
                    3, self.appliance_id, 5, {"next_service_date": ""}
                )

        appliance_after = self.db.fetch_one(
            "SELECT next_service_date FROM appliances WHERE id = %s",
            (self.appliance_id,),
        )
        self.assertEqual(appliance_after["next_service_date"], service_date)
        self.assertEqual(self.record(scheduled["id"])["status"], "Scheduled")
        self.assertEqual(self.linked_tasks(scheduled["id"])[0]["status"], "Pending")

    def test_failed_linked_task_creation_rolls_back_record_insert(self):
        service_date = date.today().isoformat()
        with patch(
            "models.maintenance_model._ensure_maintenance_task",
            side_effect=RuntimeError("task creation failed"),
        ):
            with self.assertRaisesRegex(RuntimeError, "task creation failed"):
                maintenance_model.create_maintenance_record(
                    3,
                    self.appliance_id,
                    5,
                    {
                        "maintenance_type": "Scheduled",
                        "maintenance_date": service_date,
                    },
                )

        self.assertEqual(
            self.db.fetch_one("SELECT COUNT(*) AS count FROM maintenance_records")[
                "count"
            ],
            0,
        )

    def test_duplicate_database_conflict_returns_http_409(self):
        from flask import Flask, g

        app = Flask(__name__)
        body = {
            "maintenance_type": "Repair",
            "maintenance_date": date.today().isoformat(),
        }
        with app.test_request_context("/", method="POST", json=body):
            g.current_user = {
                "family_id": 3,
                "id": 5,
                "role": "Family admin",
            }
            with patch(
                "routes.maintenance_routes.create_maintenance_record",
                side_effect=sqlite3.IntegrityError(
                    "UNIQUE constraint failed: maintenance_records.schedule"
                ),
            ):
                response, status = add_appliance_maintenance.__wrapped__(
                    self.appliance_id
                )

        self.assertEqual(status, 409)
        self.assertIn("already exists", response.get_json()["error"])

    def test_appliance_deletion_is_blocked_by_maintenance_history(self):
        maintenance_model.create_maintenance_record(
            3,
            self.appliance_id,
            5,
            {
                "maintenance_type": "Repair",
                "maintenance_date": date.today().isoformat(),
            },
        )

        with self.assertRaisesRegex(ValueError, "maintenance history"):
            appliance_model.delete_appliance(3, self.appliance_id)
        self.assertIsNotNone(
            self.db.fetch_one(
                "SELECT id FROM appliances WHERE id = %s", (self.appliance_id,)
            )
        )


class SQLiteMaintenanceSchemaValidationTests(unittest.TestCase):
    def test_adds_dismissal_column_to_existing_sqlite_records(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        appliance_id = connection.execute(
            "INSERT INTO appliances (family_id, name, created_by) "
            "VALUES (3, 'Existing appliance', 5)"
        ).lastrowid
        maintenance_id = connection.execute(
            """
            INSERT INTO maintenance_records (
                appliance_id, maintenance_type, maintenance_date, status, created_by
            )
            VALUES (?, 'Scheduled', ?, 'Scheduled', 5)
            """,
            (appliance_id, date.today().isoformat()),
        ).lastrowid
        connection.execute(
            "ALTER TABLE maintenance_records DROP COLUMN reminder_dismissed"
        )

        try:
            _init_sqlite_tables(connection)
            migrated = connection.execute(
                "SELECT status, reminder_dismissed FROM maintenance_records WHERE id = ?",
                (maintenance_id,),
            ).fetchone()
            self.assertEqual(migrated["status"], "Scheduled")
            self.assertEqual(migrated["reminder_dismissed"], 0)
        finally:
            connection.close()

    def test_rejects_maintenance_table_without_primary_key(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.executescript(
            """
            CREATE TABLE appliances (id INTEGER PRIMARY KEY);
            CREATE TABLE maintenance_records (
                id INTEGER NOT NULL,
                appliance_id INTEGER NOT NULL,
                maintenance_type TEXT,
                source TEXT,
                maintenance_date TEXT NOT NULL,
                status TEXT,
                completion_date TEXT,
                cost REAL,
                service_provider TEXT,
                notes TEXT,
                created_by INTEGER,
                created_at TEXT,
                updated_at TEXT,
                FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE RESTRICT
            );
            """
        )
        try:
            with self.assertRaisesRegex(RuntimeError, "id must be a primary key"):
                _ensure_sqlite_maintenance_schema(connection)
        finally:
            connection.close()

    def test_rejects_maintenance_table_with_composite_primary_key(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.executescript(
            """
            CREATE TABLE appliances (id INTEGER PRIMARY KEY);
            CREATE TABLE maintenance_records (
                id INTEGER NOT NULL,
                appliance_id INTEGER NOT NULL,
                maintenance_type TEXT,
                source TEXT,
                maintenance_date TEXT NOT NULL,
                status TEXT,
                completion_date TEXT,
                cost REAL,
                service_provider TEXT,
                notes TEXT,
                created_by INTEGER,
                created_at TEXT,
                updated_at TEXT,
                PRIMARY KEY (id, appliance_id),
                FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE RESTRICT
            );
            """
        )
        try:
            with self.assertRaisesRegex(RuntimeError, "only primary-key column"):
                _ensure_sqlite_maintenance_schema(connection)
        finally:
            connection.close()


class MySQLMigrationPreflightTests(unittest.TestCase):
    def test_appliance_orphan_precheck_precedes_table_ddl(self):
        from pathlib import Path

        migration_path = (
            Path(__file__).resolve().parents[2]
            / "database"
            / "migrations"
            / "001_maintenance_records.sql"
        )
        migration = migration_path.read_text(encoding="utf-8")
        orphan_check = migration.index(
            "LEFT JOIN appliances a ON a.id = mr.appliance_id"
        )
        table_create = migration.index("CREATE TABLE maintenance_records")
        table_alter = migration.index("ALTER TABLE maintenance_records")

        self.assertLess(orphan_check, table_create)
        self.assertLess(orphan_check, table_alter)
        self.assertIn(
            "Orphan maintenance_records.appliance_id values exist; "
            "migration stopped before table changes.",
            migration,
        )

    def test_reminder_dismissal_migration_is_additive_and_rerunnable(self):
        from pathlib import Path

        migration_path = (
            Path(__file__).resolve().parents[2]
            / "database"
            / "migrations"
            / "002_maintenance_reminder_dismissal.sql"
        )
        migration = migration_path.read_text(encoding="utf-8")
        self.assertIn("ADD COLUMN reminder_dismissed TINYINT(1) NOT NULL DEFAULT 0", migration)
        self.assertIn("information_schema.columns", migration)
        self.assertIn("reminder_dismissed has an incompatible definition", migration)


if __name__ == "__main__":
    unittest.main()
