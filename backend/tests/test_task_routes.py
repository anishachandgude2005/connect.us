import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from models import document_model, maintenance_model
from routes.task_routes import tasks_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, OUTSIDER = 1, 2, 3, 4
FAMILY, OTHER_FAMILY = 10, 20


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


def display_date(days):
    """How task descriptions write a date: '5 Jan 2027', with no leading zero."""
    day = date.today() + timedelta(days=days)
    return f"{day.day} {day:%b %Y}"


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class TaskRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(FAMILY, [
            (ADMIN, "Admin", "Family admin"),
            (MEMBER_ONE, "Member One", "Member"),
            (MEMBER_TWO, "Member Two", "Member"),
        ])
        self._seed_family(OTHER_FAMILY, [(OUTSIDER, "Outsider", "Family admin")])

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(tasks_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.task_model.get_db", return_value=self.db),
            patch("models.maintenance_model.get_db", return_value=self.db),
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
        for user_id, name, role in members:
            self.db.execute(
                "INSERT INTO users (id, full_name, email, password_hash, family_id, role) VALUES (%s, %s, %s, %s, %s, %s)",
                (user_id, name, f"user{user_id}@example.com", "unused", family_id, role),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, method, path, *, json=None, authenticated=True):
        self.active_user_id = user_id
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.open(method=method, path=path, json=json, headers=headers)

    def add_task(self, user_id=ADMIN, **fields):
        body = {"title": "Water the plants", **fields}
        if user_id in (ADMIN, OUTSIDER):
            body.setdefault("assigned_to", user_id)
        response = self.request_as(user_id, "POST", "/api/tasks", json=body)
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["task"]

    def set_status(self, user_id, task_id, status):
        return self.request_as(user_id, "PATCH", f"/api/tasks/{task_id}/status", json={"status": status})

    def list_tasks(self, user_id=ADMIN, query=""):
        response = self.request_as(user_id, "GET", f"/api/tasks{query}")
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()

    def add_maintenance_task(self, appliance_owner=MEMBER_ONE):
        appliance_id = self.db.execute(
            "INSERT INTO appliances (family_id, name, created_by) VALUES (%s, %s, %s)",
            (FAMILY, "Dishwasher", appliance_owner),
        )
        record = maintenance_model.create_maintenance_record(FAMILY, appliance_id, ADMIN, self.maintenance_details())
        task = next(item for item in self.list_tasks()["tasks"] if item["linked_record"])
        return appliance_id, record, task

    @staticmethod
    def maintenance_details(**changes):
        return {
            "maintenance_type": "Routine service",
            "maintenance_date": days_from_today(5),
            "service_provider": "",
            "contact_number": "",
            "cost": None,
            "notes": "",
            "status": "Scheduled",
            "completion_date": None,
            **changes,
        }

    def stored_task(self, task_id):
        return self.db.fetch_one("SELECT * FROM tasks WHERE id = %s", (task_id,))

    def test_admin_creates_edits_completes_and_deletes_any_family_task(self):
        task = self.add_task(
            title="Fix the gate",
            description="  The latch sticks  ",
            assigned_to=MEMBER_ONE,
            priority="High",
            due_date=days_from_today(3),
        )
        self.assertEqual(task["status"], "Pending")
        self.assertEqual((task["assigned_to"], task["assigned_name"]), (MEMBER_ONE, "Member One"))
        self.assertEqual((task["created_by"], task["created_by_name"]), (ADMIN, "Admin"))
        self.assertEqual(task["description"], "The latch sticks")
        self.assertEqual(task["days_until_due"], 3)
        self.assertFalse(task["is_auto_generated"])
        self.assertIsNone(task["linked_record"])
        self.assertTrue(task["can_edit"] and task["can_delete"] and task["can_change_status"])

        response = self.request_as(
            ADMIN, "PUT", f"/api/tasks/{task['id']}", json={"title": "Fix the gate latch", "assigned_to": MEMBER_TWO}
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        edited = response.get_json()["task"]
        self.assertEqual((edited["title"], edited["assigned_name"]), ("Fix the gate latch", "Member Two"))
        # PUT replaces every field, so leaving them out clears them or restores the defaults.
        self.assertEqual((edited["description"], edited["priority"], edited["due_date"]), ("", "Medium", None))

        self.assertEqual(self.set_status(ADMIN, task["id"], "Completed").status_code, 200)
        self.assertEqual(self.request_as(ADMIN, "DELETE", f"/api/tasks/{task['id']}").status_code, 200)
        self.assertIsNone(self.stored_task(task["id"]))

    def test_admins_must_assign_someone_in_the_family(self):
        cases = (
            ({}, "Choose who the task is for."),
            ({"assigned_to": OUTSIDER}, "Choose someone from your family."),
            ({"assigned_to": "abc"}, "Assignee is not valid."),
            ({"assigned_to": True}, "Assignee is not valid."),
        )
        for fields, message in cases:
            with self.subTest(fields=fields):
                response = self.request_as(ADMIN, "POST", "/api/tasks", json={"title": "Task", **fields})
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.get_json()["error"], message)

    def test_invalid_details_are_rejected(self):
        cases = (
            ({"title": "  "}, "Task title is required."),
            ({"title": "x" * 201}, "Task title must be 200 characters or fewer."),
            ({"description": "x" * 1001}, "Description must be 1000 characters or fewer."),
            ({"priority": "Urgent"}, "Priority must be one of: Low, Medium, High."),
            ({"due_date": "2026-13-01"}, "Due date must be a valid date (YYYY-MM-DD)."),
        )
        for fields, message in cases:
            with self.subTest(fields=fields):
                body = {"title": "Task", "assigned_to": ADMIN, **fields}
                response = self.request_as(ADMIN, "POST", "/api/tasks", json=body)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.get_json()["error"], message)

    def test_members_see_only_tasks_they_do_or_added(self):
        for_member = self.add_task(title="For member one", assigned_to=MEMBER_ONE)
        for_other = self.add_task(title="For member two", assigned_to=MEMBER_TWO)
        own = self.add_task(MEMBER_ONE, title="Own task")
        self.add_task(OUTSIDER, title="Other family")

        member_ids = {task["id"] for task in self.list_tasks(MEMBER_ONE)["tasks"]}
        self.assertEqual(member_ids, {for_member["id"], own["id"]})
        admin_ids = {task["id"] for task in self.list_tasks(ADMIN)["tasks"]}
        self.assertEqual(admin_ids, {for_member["id"], for_other["id"], own["id"]})

    def test_member_tasks_are_assigned_to_themselves(self):
        task = self.add_task(MEMBER_ONE, title="Homework")
        self.assertEqual((task["assigned_to"], task["created_by"], task["status"]), (MEMBER_ONE, MEMBER_ONE, "Pending"))
        self.assertEqual(self.add_task(MEMBER_ONE, assigned_to=MEMBER_ONE)["assigned_to"], MEMBER_ONE)

        response = self.request_as(MEMBER_ONE, "POST", "/api/tasks", json={"title": "Chore", "assigned_to": MEMBER_TWO})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["error"], "Only an admin can assign a task to someone else.")

    def test_members_update_the_status_of_their_assigned_tasks_only(self):
        task = self.add_task(assigned_to=MEMBER_ONE)
        response = self.set_status(MEMBER_ONE, task["id"], "In Progress")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["status"], "In Progress")

        response = self.set_status(MEMBER_TWO, task["id"], "Completed")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["error"], "You can only update tasks assigned to you.")
        self.assertEqual(self.stored_task(task["id"])["status"], "In Progress")

    def test_members_cannot_edit_or_delete_tasks_an_admin_gave_them(self):
        task = self.add_task(assigned_to=MEMBER_ONE)
        listed = self.list_tasks(MEMBER_ONE)["tasks"][0]
        self.assertEqual(
            (listed["can_edit"], listed["can_delete"], listed["can_change_status"]),
            (False, False, True),
        )
        response = self.request_as(MEMBER_ONE, "PUT", f"/api/tasks/{task['id']}", json={"title": "Changed"})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.get_json()["error"], "You can only change tasks you created.")
        self.assertEqual(self.request_as(MEMBER_ONE, "DELETE", f"/api/tasks/{task['id']}").status_code, 403)
        self.assertIsNotNone(self.stored_task(task["id"]))

    def test_members_edit_and_delete_their_own_tasks_without_reassigning_them(self):
        task = self.add_task(MEMBER_ONE, title="Own task")
        response = self.request_as(MEMBER_ONE, "PUT", f"/api/tasks/{task['id']}", json={"title": "Updated own task"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["title"], "Updated own task")

        response = self.request_as(
            MEMBER_ONE, "PUT", f"/api/tasks/{task['id']}", json={"title": "Pass it on", "assigned_to": MEMBER_TWO}
        )
        self.assertEqual(response.status_code, 403)

        # An admin hands it to someone else; the creator can still edit it, and it stays handed over.
        self.request_as(ADMIN, "PUT", f"/api/tasks/{task['id']}", json={"title": "Own task", "assigned_to": MEMBER_TWO})
        response = self.request_as(MEMBER_ONE, "PUT", f"/api/tasks/{task['id']}", json={"title": "Reworded"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["task"]["assigned_to"], MEMBER_TWO)

        self.assertEqual(self.request_as(MEMBER_ONE, "DELETE", f"/api/tasks/{task['id']}").status_code, 200)

    def test_completing_stamps_when_and_who_and_reopening_clears_both(self):
        task = self.add_task(assigned_to=MEMBER_ONE)
        completed = self.set_status(MEMBER_ONE, task["id"], "Completed").get_json()["task"]
        self.assertIsNotNone(completed["completed_at"])
        self.assertEqual(completed["completed_by"], MEMBER_ONE)
        self.assertTrue(completed["completed_by_name"])
        # Setting the same status again changes nothing, so the first completer stays.
        unchanged = self.set_status(ADMIN, task["id"], "Completed").get_json()["task"]
        self.assertEqual(
            (unchanged["completed_at"], unchanged["completed_by"]), (completed["completed_at"], MEMBER_ONE)
        )
        reopened = self.set_status(ADMIN, task["id"], "In Progress").get_json()["task"]
        self.assertEqual((reopened["completed_at"], reopened["completed_by"], reopened["completed_by_name"]), (None, None, ""))

    def test_status_must_be_a_task_status(self):
        task = self.add_task()
        for body in ({"status": "Overdue"}, {"status": "Done"}, {}):
            with self.subTest(body=body):
                response = self.request_as(ADMIN, "PATCH", f"/api/tasks/{task['id']}/status", json=body)
                self.assertEqual(response.status_code, 400)

    def test_automatic_tasks_link_their_source_and_cannot_be_edited(self):
        appliance_id, record, task = self.add_maintenance_task(appliance_owner=MEMBER_ONE)
        self.assertTrue(task["is_auto_generated"])
        self.assertIsNone(task["created_by"])
        self.assertEqual(task["assigned_to"], MEMBER_ONE)
        self.assertEqual(task["description"], f"Routine service for Dishwasher on {display_date(5)}.")
        self.assertEqual(
            task["linked_record"],
            {"type": "maintenance", "id": record["id"], "appliance_id": appliance_id, "name": "Dishwasher"},
        )
        self.assertFalse(task["can_edit"])

        for user_id in (ADMIN, MEMBER_ONE):
            with self.subTest(user_id=user_id):
                response = self.request_as(
                    user_id, "PUT", f"/api/tasks/{task['id']}", json={"title": "Renamed", "assigned_to": MEMBER_ONE}
                )
                self.assertEqual(response.status_code, 409)
                self.assertIn("added automatically", response.get_json()["error"])

        # The assignee completes it; the visit itself stays scheduled until an admin records it.
        response = self.set_status(MEMBER_ONE, task["id"], "Completed")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.stored_task(task["id"])["maintenance_id"], record["id"])
        self.assertEqual(
            self.db.fetch_one("SELECT status FROM maintenance_records WHERE id = %s", (record["id"],))["status"],
            "Scheduled",
        )

    def test_completing_a_visit_completes_its_task_by_whoever_recorded_it(self):
        _, record, task = self.add_maintenance_task()
        maintenance_model.complete_maintenance_record(
            FAMILY,
            record["id"],
            ADMIN,
            {"completion_date": None, "cost": None, "service_provider": "", "contact_number": "", "notes": ""},
        )
        stored = self.stored_task(task["id"])
        self.assertEqual(stored["status"], "Completed")
        self.assertIsNotNone(stored["completed_at"])
        self.assertEqual(stored["completed_by"], ADMIN)

    def test_only_admins_delete_automatic_tasks_and_saving_the_visit_brings_them_back(self):
        _, record, task = self.add_maintenance_task(appliance_owner=MEMBER_ONE)
        self.assertEqual(self.request_as(MEMBER_ONE, "DELETE", f"/api/tasks/{task['id']}").status_code, 403)
        self.assertEqual(self.request_as(ADMIN, "DELETE", f"/api/tasks/{task['id']}").status_code, 200)
        self.assertEqual(
            self.db.fetch_one("SELECT status FROM maintenance_records WHERE id = %s", (record["id"],))["status"],
            "Scheduled",
        )

        maintenance_model.update_maintenance_record(FAMILY, record["id"], self.maintenance_details())
        recreated = self.db.fetch_all("SELECT * FROM tasks WHERE maintenance_id = %s", (record["id"],))
        self.assertEqual(len(recreated), 1)
        self.assertIsNone(recreated[0]["created_by"])

    def test_document_renewal_tasks_link_their_document(self):
        document = document_model.create_document(
            FAMILY,
            ADMIN,
            {
                "title": "Passport",
                "category": "Passport",
                "owner_id": MEMBER_TWO,
                "issue_date": None,
                "expiry_date": days_from_today(10),
                "cloud_link": None,
                "notes": None,
            },
        )
        task = self.list_tasks(MEMBER_TWO)["tasks"][0]
        self.assertEqual((task["title"], task["assigned_to"], task["created_by"]), ("Renew Passport", MEMBER_TWO, None))
        self.assertEqual(task["linked_record"], {"type": "document", "id": document["id"], "name": "Passport"})
        self.assertTrue(task["description"].startswith(f"Passport document expires on {display_date(10)}."))

    def test_list_filters_searches_sorts_and_counts(self):
        overdue = self.add_task(title="Pay electricity bill", assigned_to=MEMBER_ONE, priority="High", due_date=days_from_today(-2))
        soon = self.add_task(title="Book car service", assigned_to=MEMBER_TWO, due_date=days_from_today(1))
        later = self.add_task(title="Plan holiday", assigned_to=ADMIN, priority="Low", due_date=days_from_today(20))
        undated = self.add_task(title="Sort old photos", description="Scan the albums", assigned_to=MEMBER_ONE)
        done = self.add_task(title="Renew gym", assigned_to=ADMIN, priority="High", due_date=days_from_today(-5))
        self.set_status(ADMIN, done["id"], "Completed")
        self.set_status(ADMIN, soon["id"], "In Progress")
        _, _, auto = self.add_maintenance_task(appliance_owner=MEMBER_ONE)
        self.add_task(OUTSIDER, title="Other family's task", due_date=days_from_today(-1))

        def ids(query):
            return [task["id"] for task in self.list_tasks(ADMIN, query)["tasks"]]

        # Open work by due date, undated after it, completed last.
        self.assertEqual(ids(""), [overdue["id"], soon["id"], auto["id"], later["id"], undated["id"], done["id"]])
        self.assertEqual(ids("?status=Overdue"), [overdue["id"]])
        self.assertEqual(ids("?status=In%20Progress"), [soon["id"]])
        self.assertEqual(ids("?priority=High"), [overdue["id"], done["id"]])
        self.assertEqual(ids(f"?assigned_to={MEMBER_TWO}"), [soon["id"]])
        self.assertEqual(ids("?origin=auto"), [auto["id"]])
        self.assertNotIn(auto["id"], ids("?origin=manual"))
        self.assertEqual(ids("?search=ALBUM"), [undated["id"]])
        self.assertEqual(ids("?sort=priority")[:2], [overdue["id"], done["id"]])
        self.assertEqual(ids(f"?id={later['id']}"), [later["id"]])
        # One task by id still follows who may see it.
        member_ids = [task["id"] for task in self.list_tasks(MEMBER_ONE, f"?id={soon['id']}")["tasks"]]
        self.assertEqual(member_ids, [])

        page = self.list_tasks(ADMIN, "?page=2&page_size=4")
        self.assertEqual(page["pagination"], {"page": 2, "page_size": 4, "total": 6, "total_pages": 2})
        self.assertEqual([task["id"] for task in page["tasks"]], [undated["id"], done["id"]])

        self.assertEqual(
            page["summary"],
            {"total": 6, "Pending": 3, "In Progress": 1, "Completed": 1, "Overdue": 1},
        )
        member_summary = self.list_tasks(MEMBER_ONE, "?status=Completed")["summary"]
        self.assertEqual(member_summary, {"total": 3, "Pending": 2, "In Progress": 0, "Completed": 0, "Overdue": 1})
        overdue_flags = {task["id"]: task["is_overdue"] for task in self.list_tasks(ADMIN)["tasks"]}
        self.assertTrue(overdue_flags[overdue["id"]])
        self.assertFalse(overdue_flags[done["id"]])

    def test_list_rejects_unknown_filters_and_sorts(self):
        for query in ("?status=Done", "?priority=Urgent", "?origin=robot", "?sort=title", "?assigned_to=abc", "?id=0"):
            with self.subTest(query=query):
                self.assertEqual(self.request_as(ADMIN, "GET", f"/api/tasks{query}").status_code, 400)

    def test_tasks_of_another_family_are_not_found(self):
        task = self.add_task(assigned_to=MEMBER_ONE)
        for method, path, body in (
            ("PUT", f"/api/tasks/{task['id']}", {"title": "Mine now", "assigned_to": OUTSIDER}),
            ("PATCH", f"/api/tasks/{task['id']}/status", {"status": "Completed"}),
            ("DELETE", f"/api/tasks/{task['id']}", None),
        ):
            with self.subTest(method=method):
                self.assertEqual(self.request_as(OUTSIDER, method, path, json=body).status_code, 404)
        self.assertEqual(self.stored_task(task["id"])["status"], "Pending")

    def test_unauthenticated_requests_receive_401(self):
        for method, path in (
            ("GET", "/api/tasks"),
            ("POST", "/api/tasks"),
            ("PUT", "/api/tasks/1"),
            ("PATCH", "/api/tasks/1/status"),
            ("DELETE", "/api/tasks/1"),
        ):
            with self.subTest(method=method, path=path):
                response = self.request_as(ADMIN, method, path, json={}, authenticated=False)
                self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
