import sqlite3
import unittest
from datetime import date
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from models import appliance_model, maintenance_model, task_model
from routes.task_routes import tasks_bp


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class TaskAuthorizationRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(
            10,
            [
                (1, "Admin", "admin@example.com", "Family admin"),
                (2, "Member One", "one@example.com", "Member"),
                (3, "Member Two", "two@example.com", "Member"),
            ],
        )
        self._seed_family(
            20,
            [(4, "Outsider", "outsider@example.com", "Family admin")],
        )

        self.app = Flask(__name__)
        self.app.register_blueprint(tasks_bp)
        self.client = self.app.test_client()
        self.user = None

        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._token_user_id),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self._user_by_id(user_id),
            ),
            patch("models.task_model.get_db", return_value=self.db),
            patch("models.maintenance_model.get_db", return_value=self.db),
            patch("models.appliance_model.get_db", return_value=self.db),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _seed_family(self, family_id, users):
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) "
            "VALUES (%s, %s, %s, %s)",
            (family_id, f"Family {family_id}", f"FAM-{family_id}", users[0][0]),
        )
        for user_id, full_name, email, role in users:
            self.db.execute(
                """
                INSERT INTO users (id, full_name, email, password_hash, family_id, role)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (user_id, full_name, email, "unused", family_id, role),
            )

    def _token_user_id(self, token):
        return self.user["id"] if token == "valid" and self.user else None

    def _user_by_id(self, user_id):
        row = self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        return row

    def _as_user(self, user_id):
        self.user = self._user_by_id(user_id)

    def request_as(self, user_id, method, path, *, json=None, authenticated=True):
        self._as_user(user_id)
        headers = {"Authorization": "Bearer valid"} if authenticated else {}
        return self.client.open(
            method=method,
            path=path,
            json=json,
            headers=headers,
        )

    def _create_task(self, title, created_by, assigned_to=None, **extra):
        return task_model.create_task(
            10,
            created_by,
            {
                "title": title,
                "assigned_to": assigned_to,
                **extra,
            },
            db=self.db,
        )

    def _create_maintenance_reminder(
        self, family_id, created_by, service_interval_days=None
    ):
        appliance_id = self.db.execute(
            """
            INSERT INTO appliances (
                family_id, name, created_by, next_service_date,
                service_interval_days
            )
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                family_id,
                "Dishwasher",
                created_by,
                date.today().isoformat(),
                service_interval_days,
            ),
        )
        appliance = self.db.fetch_one(
            "SELECT * FROM appliances WHERE id = %s",
            (appliance_id,),
        )
        record = maintenance_model.ensure_automatic_service_record(
            family_id, created_by, appliance
        )
        task = self.db.fetch_one(
            "SELECT * FROM tasks WHERE maintenance_id = %s",
            (record["id"],),
        )
        return appliance_id, record, task

    def test_admin_can_view_create_edit_delete_and_update_any_family_task(self):
        member_task = self._create_task("Member task", 2, 2)
        shared_task = self._create_task("Shared task", 2)

        response = self.request_as(1, "GET", "/api/tasks")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {task["id"] for task in response.get_json()["tasks"]},
            {member_task["id"], shared_task["id"]},
        )

        response = self.request_as(
            1, "POST", "/api/tasks", json={"title": "Admin shared"}
        )
        self.assertEqual(response.status_code, 201)
        admin_shared = response.get_json()["task"]
        self.assertIsNone(admin_shared["assigned_to"])

        response = self.request_as(
            1,
            "POST",
            "/api/tasks",
            json={"title": "Admin assigned", "assigned_to": 2},
        )
        self.assertEqual(response.status_code, 201)
        admin_assigned = response.get_json()["task"]
        self.assertEqual(admin_assigned["assigned_to"], 2)

        response = self.request_as(
            1,
            "PUT",
            f"/api/tasks/{member_task['id']}",
            json={"title": "Admin edited member task"},
        )
        self.assertEqual(response.status_code, 200)

        response = self.request_as(
            1,
            "PATCH",
            f"/api/tasks/{shared_task['id']}/status",
            json={"status": "Completed"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["status"], "Completed")

        response = self.request_as(1, "DELETE", f"/api/tasks/{member_task['id']}")
        self.assertEqual(response.status_code, 200)

    def test_member_sees_shared_and_assigned_tasks_only(self):
        shared = self._create_task("Shared", 1)
        assigned_to_member = self._create_task("Assigned here", 1, 2)
        assigned_to_other = self._create_task("Private elsewhere", 1, 3)
        other_family = task_model.create_task(
            20,
            4,
            {"title": "Different family", "assigned_to": 4},
            db=self.db,
        )

        response = self.request_as(2, "GET", "/api/tasks")

        self.assertEqual(response.status_code, 200)
        returned_ids = {task["id"] for task in response.get_json()["tasks"]}
        self.assertEqual(returned_ids, {shared["id"], assigned_to_member["id"]})
        self.assertNotIn(assigned_to_other["id"], returned_ids)
        self.assertNotIn(other_family["id"], returned_ids)

    def test_member_creation_is_individual_and_uses_authenticated_identity(self):
        response = self.request_as(
            2,
            "POST",
            "/api/tasks",
            json={
                "title": "My task",
                "created_by": 1,
                "assigned_to": 2,
                "assigned_name": "Spoofed name",
            },
        )

        self.assertEqual(response.status_code, 201)
        task = response.get_json()["task"]
        self.assertEqual(task["created_by"], 2)
        self.assertEqual(task["assigned_to"], 2)
        self.assertEqual(task["assigned_name"], "Member One")
        self.assertEqual(task["status"], "Pending")

    def test_member_cannot_assign_task_to_another_user(self):
        response = self.request_as(
            2,
            "POST",
            "/api/tasks",
            json={"title": "Not mine to assign", "assigned_to": 3},
        )
        self.assertEqual(response.status_code, 403)

    def test_invalid_or_cross_family_assignees_are_rejected(self):
        for user_id in (4, 999, 2.5):
            with self.subTest(user_id=user_id):
                response = self.request_as(
                    1,
                    "POST",
                    "/api/tasks",
                    json={"title": "Invalid assignment", "assigned_to": user_id},
                )
                self.assertEqual(response.status_code, 400)

    def test_member_can_update_status_of_assigned_task_only(self):
        assigned = self._create_task("Assigned by admin", 1, 2)
        other = self._create_task("Assigned to someone else", 1, 3)

        response = self.request_as(
            2,
            "PATCH",
            f"/api/tasks/{assigned['id']}/status",
            json={"status": "In Progress"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["status"], "In Progress")

        response = self.request_as(
            2,
            "PATCH",
            f"/api/tasks/{other['id']}/status",
            json={"status": "Completed"},
        )
        self.assertEqual(response.status_code, 403)

    def test_member_cannot_edit_or_delete_shared_or_admin_created_tasks(self):
        shared = self._create_task("Shared", 1)
        admin_assigned = self._create_task("Admin assigned", 1, 2)

        for task in (shared, admin_assigned):
            with self.subTest(task_id=task["id"]):
                response = self.request_as(
                    2,
                    "PUT",
                    f"/api/tasks/{task['id']}",
                    json={"title": "Unauthorized edit"},
                )
                self.assertEqual(response.status_code, 403)
                response = self.request_as(
                    2,
                    "PATCH",
                    f"/api/tasks/{task['id']}/status",
                    json={"status": "Completed"},
                )
                if task["id"] == shared["id"]:
                    self.assertEqual(response.status_code, 403)
                else:
                    self.assertEqual(response.status_code, 200)
                response = self.request_as(
                    2, "DELETE", f"/api/tasks/{task['id']}"
                )
                self.assertEqual(response.status_code, 403)

    def test_member_cannot_reassign_their_own_task(self):
        task = self._create_task("Own task", 2, 2)
        response = self.request_as(
            2,
            "PUT",
            f"/api/tasks/{task['id']}",
            json={"title": "Reassigned", "assigned_to": 3},
        )
        self.assertEqual(response.status_code, 403)

    def test_member_can_edit_and_delete_their_own_individual_task(self):
        response = self.request_as(
            2, "POST", "/api/tasks", json={"title": "Own task"}
        )
        task = response.get_json()["task"]

        response = self.request_as(
            2,
            "PUT",
            f"/api/tasks/{task['id']}",
            json={"title": "Updated own task", "assigned_to": 2},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["title"], "Updated own task")

        response = self.request_as(2, "DELETE", f"/api/tasks/{task['id']}")
        self.assertEqual(response.status_code, 200)

    def test_admin_can_dismiss_maintenance_reminder_across_reconciliation_and_new_cycle(self):
        appliance_id, record, task = self._create_maintenance_reminder(
            10, 2, service_interval_days=7
        )

        response = self.request_as(1, "DELETE", f"/api/tasks/{task['id']}")

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(
            self.db.fetch_one("SELECT id FROM tasks WHERE id = %s", (task["id"],))
        )
        dismissed = self.db.fetch_one(
            "SELECT status, reminder_dismissed FROM maintenance_records WHERE id = %s",
            (record["id"],),
        )
        self.assertEqual(dismissed["status"], "Scheduled")
        self.assertEqual(dismissed["reminder_dismissed"], 1)

        appliance_model.list_appliances(10)

        self.assertEqual(
            self.db.fetch_all(
                "SELECT id FROM tasks WHERE maintenance_id = %s",
                (record["id"],),
            ),
            [],
        )
        self.assertEqual(
            self.db.fetch_one(
                "SELECT status FROM maintenance_records WHERE id = %s",
                (record["id"],),
            )["status"],
            "Scheduled",
        )

        completed = maintenance_model.complete_maintenance_record(
            10, record["id"], 1, {"completion_date": date.today().isoformat()}
        )
        self.assertEqual(completed["status"], "Completed")
        next_record = self.db.fetch_one(
            """
            SELECT * FROM maintenance_records
            WHERE appliance_id = %s AND id != %s AND status = 'Scheduled'
            """,
            (appliance_id, record["id"]),
        )
        self.assertIsNotNone(next_record)
        self.assertEqual(next_record["reminder_dismissed"], 0)
        self.assertEqual(
            len(self.db.fetch_all(
                "SELECT id FROM tasks WHERE maintenance_id = %s",
                (next_record["id"],),
            )),
            1,
        )

    def test_member_can_dismiss_only_their_own_linked_maintenance_reminder(self):
        _, record, task = self._create_maintenance_reminder(10, 2)

        response = self.request_as(2, "DELETE", f"/api/tasks/{task['id']}")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            self.db.fetch_one(
                "SELECT reminder_dismissed FROM maintenance_records WHERE id = %s",
                (record["id"],),
            )["reminder_dismissed"],
            1,
        )

    def test_member_cannot_dismiss_an_admin_linked_reminder(self):
        _, record, task = self._create_maintenance_reminder(10, 1)

        response = self.request_as(2, "DELETE", f"/api/tasks/{task['id']}")

        self.assertEqual(response.status_code, 403)
        self.assertIsNotNone(
            self.db.fetch_one("SELECT id FROM tasks WHERE id = %s", (task["id"],))
        )
        self.assertEqual(
            self.db.fetch_one(
                "SELECT reminder_dismissed FROM maintenance_records WHERE id = %s",
                (record["id"],),
            )["reminder_dismissed"],
            0,
        )

    def test_linked_task_deletion_is_family_scoped(self):
        _, record, task = self._create_maintenance_reminder(20, 4)

        for user_id in (1, 2):
            with self.subTest(user_id=user_id):
                response = self.request_as(
                    user_id, "DELETE", f"/api/tasks/{task['id']}"
                )
                self.assertEqual(response.status_code, 404)

        self.assertIsNotNone(
            self.db.fetch_one("SELECT id FROM tasks WHERE id = %s", (task["id"],))
        )
        self.assertEqual(
            self.db.fetch_one(
                "SELECT reminder_dismissed FROM maintenance_records WHERE id = %s",
                (record["id"],),
            )["reminder_dismissed"],
            0,
        )

    def test_task_is_not_deleted_when_dismissal_persistence_fails(self):
        _, record, task = self._create_maintenance_reminder(10, 1)
        self.db.conn.execute(
            """
            CREATE TRIGGER reject_reminder_dismissal
            BEFORE UPDATE OF reminder_dismissed ON maintenance_records
            BEGIN
                SELECT RAISE(ABORT, 'dismissal persistence failed');
            END
            """
        )

        with self.assertRaisesRegex(sqlite3.IntegrityError, "dismissal persistence failed"):
            task_model.delete_task(10, task["id"])

        self.assertIsNotNone(
            self.db.fetch_one("SELECT id FROM tasks WHERE id = %s", (task["id"],))
        )
        self.assertEqual(
            self.db.fetch_one(
                "SELECT reminder_dismissed FROM maintenance_records WHERE id = %s",
                (record["id"],),
            )["reminder_dismissed"],
            0,
        )

    def test_member_cannot_access_another_familys_task_by_id(self):
        task = task_model.create_task(
            20,
            4,
            {"title": "Outsider task", "assigned_to": 4},
            db=self.db,
        )
        response = self.request_as(
            2,
            "PATCH",
            f"/api/tasks/{task['id']}/status",
            json={"status": "Completed"},
        )
        self.assertEqual(response.status_code, 404)

    def test_unauthenticated_requests_receive_401(self):
        requests = (
            ("GET", "/api/tasks", None),
            ("POST", "/api/tasks", {"title": "No auth"}),
            ("PUT", "/api/tasks/1", {"title": "No auth"}),
            ("PATCH", "/api/tasks/1/status", {"status": "Completed"}),
            ("DELETE", "/api/tasks/1", None),
        )
        for method, path, body in requests:
            with self.subTest(method=method):
                response = self.request_as(
                    2,
                    method,
                    path,
                    json=body,
                    authenticated=False,
                )
                self.assertEqual(response.status_code, 401)

    def test_maintenance_link_is_preserved_when_member_completes_reminder_task(self):
        appliance_id = self.db.execute(
            """
            INSERT INTO appliances (family_id, name, created_by)
            VALUES (%s, %s, %s)
            """,
            (10, "Dishwasher", 1),
        )
        maintenance_id = self.db.execute(
            """
            INSERT INTO maintenance_records (
                appliance_id, maintenance_type, maintenance_date, status, created_by
            )
            VALUES (%s, %s, %s, %s, %s)
            """,
            (appliance_id, "Repair", date.today().isoformat(), "Scheduled", 1),
        )
        task = task_model.create_task(
            10,
            1,
            {"title": "Repair dishwasher", "assigned_to": 2},
            maintenance_id=maintenance_id,
            db=self.db,
        )

        response = self.request_as(
            2,
            "PATCH",
            f"/api/tasks/{task['id']}/status",
            json={"status": "Completed"},
        )

        self.assertEqual(response.status_code, 200)
        updated_task = self.db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s", (task["id"],)
        )
        maintenance = self.db.fetch_one(
            "SELECT * FROM maintenance_records WHERE id = %s",
            (maintenance_id,),
        )
        self.assertEqual(updated_task["maintenance_id"], maintenance_id)
        self.assertEqual(updated_task["status"], "Completed")
        self.assertEqual(maintenance["status"], "Scheduled")


if __name__ == "__main__":
    unittest.main()
