import os
import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import MagicMock, patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from config.expiry import format_display_date
from config.mailer import send_email
from models.reminder_model import reminder_alert, send_due_reminders
from routes.notification_routes import notifications_bp
from routes.purchase_routes import purchases_bp
from routes.task_routes import tasks_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, OUTSIDER = 1, 2, 3, 4
FAMILY, OTHER_FAMILY = 10, 20


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class NotificationTestCase(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(FAMILY, [
            (ADMIN, "Asha Admin", "Family admin"),
            (MEMBER_ONE, "Ravi Member", "Member"),
            (MEMBER_TWO, "Meera Member", "Member"),
        ])
        self._seed_family(OTHER_FAMILY, [(OUTSIDER, "Outsider", "Family admin")])

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        for blueprint in (notifications_bp, tasks_bp, purchases_bp):
            self.app.register_blueprint(blueprint)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.sent_emails = []
        self.email_delivers = True
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.notification_model.get_db", return_value=self.db),
            patch("models.task_model.get_db", return_value=self.db),
            patch("models.purchase_model.get_db", return_value=self.db),
            patch("models.reminder_model.get_db", return_value=self.db),
            patch("models.reminder_model.send_email", side_effect=self._send_email),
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
                "INSERT INTO users (id, full_name, email, password_hash, is_verified, family_id, role) "
                "VALUES (%s, %s, %s, %s, 1, %s, %s)",
                (user_id, name, f"user{user_id}@example.com", "unused", family_id, role),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def _send_email(self, to_address, subject, body):
        self.sent_emails.append({"to": to_address, "subject": subject, "body": body})
        return self.email_delivers

    def request_as(self, user_id, method, path, *, json=None):
        self.active_user_id = user_id
        return self.client.open(method=method, path=path, json=json, headers={"Authorization": "Bearer test-token"})

    def notifications_for(self, user_id):
        return self.db.fetch_all(
            "SELECT * FROM notifications WHERE user_id = %s ORDER BY id", (user_id,)
        )

    def add_notification(self, user_id, title, *, status="Unread"):
        return self.db.execute(
            "INSERT INTO notifications (user_id, title, message, notification_type, status, reference_id) "
            "VALUES (%s, %s, %s, 'Task', %s, 1)",
            (user_id, title, f"About {title}", status),
        )

    def add_task(self, title, due_in, *, assigned_to=MEMBER_ONE, status="Pending"):
        return self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, created_by, status, due_date) VALUES (%s, %s, %s, %s, %s, %s)",
            (FAMILY, title, assigned_to, ADMIN, status, days_from_today(due_in)),
        )


class NotificationRouteTests(NotificationTestCase):
    def test_list_shows_only_your_own_notifications_newest_first(self):
        self.add_notification(MEMBER_ONE, "First")
        self.add_notification(MEMBER_ONE, "Second", status="Read")
        self.add_notification(MEMBER_TWO, "Someone else's")

        response = self.request_as(MEMBER_ONE, "GET", "/api/notifications?page=1&page_size=10")

        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertEqual([item["title"] for item in body["notifications"]], ["Second", "First"])
        self.assertEqual(body["pagination"]["total"], 2)
        self.assertEqual(
            set(body["notifications"][0]),
            {"id", "title", "message", "notification_type", "status", "reference_id", "event_date", "created_at", "read_at"},
        )

    def test_status_filter_and_unread_count(self):
        self.add_notification(MEMBER_ONE, "Unread one")
        self.add_notification(MEMBER_ONE, "Read one", status="Read")
        self.add_notification(MEMBER_ONE, "Unread two")

        unread = self.request_as(MEMBER_ONE, "GET", "/api/notifications?status=Unread").get_json()
        self.assertEqual([item["title"] for item in unread["notifications"]], ["Unread two", "Unread one"])
        count = self.request_as(MEMBER_ONE, "GET", "/api/notifications/unread-count")
        self.assertEqual(count.get_json(), {"unread_count": 2})
        self.assertEqual(self.request_as(MEMBER_ONE, "GET", "/api/notifications?status=Seen").status_code, 400)

    def test_marking_read_is_limited_to_your_own_and_keeps_the_first_read_time(self):
        own = self.add_notification(MEMBER_ONE, "Mine")
        other = self.add_notification(MEMBER_TWO, "Theirs")

        response = self.request_as(MEMBER_ONE, "PATCH", f"/api/notifications/{own}/read")
        self.assertEqual(response.status_code, 200)
        notification = response.get_json()["notification"]
        self.assertEqual(notification["status"], "Read")
        self.assertIsNotNone(notification["read_at"])

        self.db.execute("UPDATE notifications SET read_at = '2020-01-01 00:00:00' WHERE id = %s", (own,))
        again = self.request_as(MEMBER_ONE, "PATCH", f"/api/notifications/{own}/read").get_json()["notification"]
        self.assertEqual(again["read_at"], "2020-01-01T00:00:00Z")

        denied = self.request_as(MEMBER_ONE, "PATCH", f"/api/notifications/{other}/read")
        self.assertEqual(denied.status_code, 404)
        self.assertEqual(self.notifications_for(MEMBER_TWO)[0]["status"], "Unread")

    def test_read_all_marks_only_your_own(self):
        self.add_notification(MEMBER_ONE, "One")
        self.add_notification(MEMBER_ONE, "Two")
        self.add_notification(MEMBER_TWO, "Theirs")

        response = self.request_as(MEMBER_ONE, "PATCH", "/api/notifications/read-all")

        self.assertEqual(response.get_json(), {"unread_count": 0})
        self.assertEqual({row["status"] for row in self.notifications_for(MEMBER_ONE)}, {"Read"})
        self.assertEqual(self.notifications_for(MEMBER_TWO)[0]["status"], "Unread")

    def test_requires_sign_in(self):
        self.assertEqual(self.client.get("/api/notifications").status_code, 401)


class NotificationTriggerTests(NotificationTestCase):
    def test_assigning_a_task_to_someone_else_notifies_them(self):
        due = days_from_today(4)
        created = self.request_as(
            ADMIN, "POST", "/api/tasks", json={"title": "Pay electricity bill", "assigned_to": MEMBER_ONE, "due_date": due}
        )
        self.assertEqual(created.status_code, 201, created.get_json())
        task_id = created.get_json()["task"]["id"]

        [notification] = self.notifications_for(MEMBER_ONE)
        self.assertEqual(notification["notification_type"], "Task")
        self.assertEqual(notification["reference_id"], task_id)
        self.assertEqual(notification["title"], "New task: Pay electricity bill")
        self.assertEqual(notification["message"], f"Asha Admin assigned this task to you, due {format_display_date(due)}.")

    def test_no_notice_for_your_own_task_or_an_edit_that_keeps_the_assignee(self):
        own = self.request_as(MEMBER_ONE, "POST", "/api/tasks", json={"title": "Water plants"})
        self.assertEqual(own.status_code, 201, own.get_json())
        assigned = self.request_as(ADMIN, "POST", "/api/tasks", json={"title": "Book cab", "assigned_to": MEMBER_ONE})
        task_id = assigned.get_json()["task"]["id"]

        edited = self.request_as(
            ADMIN, "PUT", f"/api/tasks/{task_id}", json={"title": "Book a cab", "assigned_to": MEMBER_ONE}
        )

        self.assertEqual(edited.status_code, 200, edited.get_json())
        self.assertEqual([row["title"] for row in self.notifications_for(MEMBER_ONE)], ["New task: Book cab"])

    def test_reassigning_a_task_notifies_the_new_assignee(self):
        task_id = self.request_as(
            ADMIN, "POST", "/api/tasks", json={"title": "Book cab", "assigned_to": MEMBER_ONE}
        ).get_json()["task"]["id"]

        self.request_as(ADMIN, "PUT", f"/api/tasks/{task_id}", json={"title": "Book cab", "assigned_to": MEMBER_TWO})

        [notification] = self.notifications_for(MEMBER_TWO)
        self.assertEqual(notification["message"], "Asha Admin assigned this task to you.")

    def test_handling_a_purchase_notifies_the_requester(self):
        purchase_id = self.request_as(
            MEMBER_ONE, "POST", "/api/purchases", json={"item_name": "Air fryer"}
        ).get_json()["purchase"]["id"]

        response = self.request_as(ADMIN, "PATCH", f"/api/purchases/{purchase_id}/status", json={"status": "Approved"})

        self.assertEqual(response.status_code, 200, response.get_json())
        [notification] = self.notifications_for(MEMBER_ONE)
        self.assertEqual(notification["notification_type"], "Purchase")
        self.assertEqual(notification["reference_id"], purchase_id)
        self.assertEqual(notification["title"], "Purchase approved: Air fryer")
        self.assertEqual(notification["message"], "Asha Admin marked your request as Approved.")

    def test_an_admin_handling_their_own_purchase_gets_no_notice(self):
        purchase_id = self.request_as(
            ADMIN, "POST", "/api/purchases", json={"item_name": "Printer ink"}
        ).get_json()["purchase"]["id"]

        self.request_as(ADMIN, "PATCH", f"/api/purchases/{purchase_id}/status", json={"status": "Rejected"})

        self.assertEqual(self.notifications_for(ADMIN), [])


class ReminderJobTests(NotificationTestCase):
    def email_logs(self):
        return self.db.fetch_all("SELECT task_id, user_id, alert_type, delivery_status, sent_at FROM email_logs ORDER BY id")

    def test_alert_is_the_most_urgent_window_reached(self):
        expected = {-1: None, 0: "7-day", 7: "7-day", 8: "15-day", 15: "15-day", 16: "30-day", 30: "30-day", 31: None}
        for days_left, alert in expected.items():
            with self.subTest(days_left=days_left):
                self.assertEqual(reminder_alert(days_left), alert)

    def test_emails_and_notifies_the_assignee_once(self):
        task_id = self.add_task("Service AC", 5)

        summary = send_due_reminders()

        self.assertEqual(summary, {"renewal_tasks": 0, "emails_sent": 1, "emails_failed": 0, "task_notifications": 1, "event_notifications": 0, "notifications_removed": 0})
        [email] = self.sent_emails
        self.assertEqual(email["to"], "user2@example.com")
        self.assertEqual(email["subject"], "Reminder: Service AC is due in 5 days")
        self.assertIn(f"due in 5 days, on {format_display_date(days_from_today(5))}", email["body"])
        [log] = self.email_logs()
        self.assertEqual((log["task_id"], log["user_id"], log["alert_type"], log["delivery_status"]), (task_id, MEMBER_ONE, "7-day", "sent"))
        self.assertIsNotNone(log["sent_at"])
        [notification] = self.notifications_for(MEMBER_ONE)
        self.assertEqual((notification["title"], notification["reference_id"]), ("Reminder: Service AC", task_id))

        rerun = send_due_reminders()

        self.assertEqual(rerun, {"renewal_tasks": 0, "emails_sent": 0, "emails_failed": 0, "task_notifications": 0, "event_notifications": 0, "notifications_removed": 0})
        self.assertEqual(len(self.sent_emails), 1)
        self.assertEqual(len(self.notifications_for(MEMBER_ONE)), 1)

    def test_skips_tasks_outside_the_windows_finished_or_overdue(self):
        self.add_task("Due in 20 days", 20)
        self.add_task("Due in 12 days", 12)
        self.add_task("Due today", 0)
        self.add_task("Too far off", 31)
        self.add_task("Overdue", -1)
        self.add_task("Already done", 3, status="Completed")

        send_due_reminders()

        self.assertEqual(
            {(log["task_id"], log["alert_type"]) for log in self.email_logs()},
            {(1, "30-day"), (2, "15-day"), (3, "7-day")},
        )
        self.assertIn("Reminder: Due today is due today", [email["subject"] for email in self.sent_emails])

    def test_a_later_window_sends_the_next_alert(self):
        task_id = self.add_task("Renew passport", 12)
        send_due_reminders()
        self.db.execute("UPDATE tasks SET due_date = %s WHERE id = %s", (days_from_today(6), task_id))

        send_due_reminders()

        self.assertEqual([log["alert_type"] for log in self.email_logs()], ["15-day", "7-day"])
        self.assertEqual(len(self.notifications_for(MEMBER_ONE)), 2)

    def test_a_failed_email_is_retried_on_the_same_row_without_a_second_notice(self):
        self.add_task("Service AC", 5)
        self.email_delivers = False

        failed = send_due_reminders()

        self.assertEqual((failed["emails_failed"], failed["task_notifications"]), (1, 1))
        self.assertEqual(self.email_logs()[0]["delivery_status"], "failed")

        self.email_delivers = True
        retried = send_due_reminders()

        self.assertEqual((retried["emails_sent"], retried["task_notifications"]), (1, 0))
        [log] = self.email_logs()
        self.assertEqual(log["delivery_status"], "sent")
        self.assertEqual(len(self.notifications_for(MEMBER_ONE)), 1)

    def test_skips_assignees_who_cannot_receive_email(self):
        self.add_task("Unverified", 5, assigned_to=MEMBER_ONE)
        self.add_task("Inactive", 5, assigned_to=MEMBER_TWO)
        self.db.execute("UPDATE users SET is_verified = 0 WHERE id = %s", (MEMBER_ONE,))
        self.db.execute("UPDATE users SET account_status = 'inactive' WHERE id = %s", (MEMBER_TWO,))

        summary = send_due_reminders()

        self.assertEqual(summary["emails_sent"], 0)
        self.assertEqual(self.email_logs(), [])

    def test_adds_the_renewal_task_of_a_document_that_came_into_its_window(self):
        # Saved while still valid, so it has no renewal task yet.
        document_id = self.db.execute(
            "INSERT INTO documents (family_id, title, category, owner_id, expiry_date, created_by) "
            "VALUES (%s, 'Car insurance', 'Insurance', %s, %s, %s)",
            (FAMILY, MEMBER_ONE, days_from_today(10), ADMIN),
        )

        summary = send_due_reminders()

        self.assertEqual((summary["renewal_tasks"], summary["emails_sent"]), (1, 1))
        task = self.db.fetch_one("SELECT * FROM tasks WHERE document_id = %s", (document_id,))
        self.assertEqual((task["title"], task["assigned_to"], task["is_auto_generated"]), ("Renew Car insurance", MEMBER_ONE, 1))
        self.assertEqual(self.email_logs()[0]["alert_type"], "15-day")

        self.assertEqual(send_due_reminders()["renewal_tasks"], 0)
        self.assertEqual(self.db.fetch_one("SELECT COUNT(*) AS total FROM tasks")["total"], 1)

    def test_a_renewal_task_turns_high_priority_once_its_document_expires(self):
        # Saved while expiring soon (Medium); the document expired since.
        document_id = self.db.execute(
            "INSERT INTO documents (family_id, title, category, owner_id, expiry_date, created_by) "
            "VALUES (%s, 'Car PUC', 'Vehicle', %s, %s, %s)",
            (FAMILY, MEMBER_ONE, days_from_today(-1), ADMIN),
        )
        self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, priority, due_date, document_id, is_auto_generated) "
            "VALUES (%s, 'Renew Car PUC', %s, 'Medium', %s, %s, 1)",
            (FAMILY, MEMBER_ONE, days_from_today(-1), document_id),
        )

        self.assertEqual(send_due_reminders()["renewal_tasks"], 1)

        task = self.db.fetch_one("SELECT priority FROM tasks WHERE document_id = %s", (document_id,))
        self.assertEqual(task["priority"], "High")
        self.assertEqual(send_due_reminders()["renewal_tasks"], 0)

    def add_event(self, title, event_date, **fields):
        columns = {"family_id": FAMILY, "title": title, "event_date": event_date, "created_by": ADMIN, **fields}
        return self.db.execute(
            f"INSERT INTO events ({', '.join(columns)}) VALUES ({', '.join(['%s'] * len(columns))})",
            tuple(columns.values()),
        )

    def test_the_family_hears_about_an_event_a_week_ahead_once(self):
        birthday = date.today() + timedelta(days=7)
        event_id = self.add_event(
            "Ravi's birthday", f"2000-{birthday:%m-%d}", event_type="Birthday", is_recurring_yearly=1,
            related_user_id=MEMBER_ONE, location="Home",
        )
        self.add_event("Too far off", days_from_today(8))
        self.db.execute("INSERT INTO events (family_id, title, event_date, created_by) VALUES (%s, 'Elsewhere', %s, %s)",
                        (OTHER_FAMILY, days_from_today(2), OUTSIDER))
        self.db.execute("UPDATE users SET account_status = 'inactive' WHERE id = %s", (MEMBER_TWO,))

        summary = send_due_reminders()

        # Not Ravi (it's his birthday), not the inactive member, not the other family's event.
        self.assertEqual(summary["event_notifications"], 2)
        [notification] = self.notifications_for(ADMIN)
        self.assertEqual(
            (notification["notification_type"], notification["reference_id"], notification["title"], notification["message"]),
            ("Event", event_id, "Coming up: Ravi's birthday", f"In 7 days, on {format_display_date(birthday.isoformat())}. At Home."),
        )
        self.assertEqual(self.notifications_for(MEMBER_ONE), [])
        self.assertEqual(self.notifications_for(MEMBER_TWO), [])
        self.assertEqual([row["title"] for row in self.notifications_for(OUTSIDER)], ["Coming up: Elsewhere"])

        self.assertEqual(send_due_reminders()["event_notifications"], 0)

    def test_an_event_reminder_names_the_date_it_is_about(self):
        birthday = date.today() + timedelta(days=3)
        event_id = self.add_event("Ravi's birthday", f"2000-{birthday:%m-%d}", is_recurring_yearly=1)
        send_due_reminders()
        task_notice = self.add_notification(ADMIN, "A task notice")

        listed = self.request_as(ADMIN, "GET", "/api/notifications").get_json()["notifications"]
        dates = {row["title"]: row["event_date"] for row in listed}
        # This year's date, not the year 2000 the birthday was entered with.
        self.assertEqual(dates, {"Coming up: Ravi's birthday": birthday.isoformat(), "A task notice": None})

        [event_notice] = [row for row in listed if row["notification_type"] == "Event" and row["reference_id"] == event_id]
        read = self.request_as(ADMIN, "PATCH", f"/api/notifications/{event_notice['id']}/read").get_json()["notification"]
        self.assertEqual(read["event_date"], birthday.isoformat())

        # A deleted event leaves the reminder without a date; its link falls back to the calendar.
        self.db.execute("DELETE FROM events WHERE id = %s", (event_id,))
        listed = self.request_as(ADMIN, "GET", "/api/notifications").get_json()["notifications"]
        self.assertEqual({row["id"]: row["event_date"] for row in listed}, {event_notice["id"]: None, task_notice: None})

    def test_old_read_notifications_are_removed(self):
        old_read = self.add_notification(MEMBER_ONE, "Old and read", status="Read")
        recent_read = self.add_notification(MEMBER_ONE, "Recently read", status="Read")
        old_unread = self.add_notification(MEMBER_ONE, "Old but unread")
        self.db.execute("UPDATE notifications SET read_at = datetime('now', '-91 days') WHERE id = %s", (old_read,))
        self.db.execute("UPDATE notifications SET read_at = datetime('now', '-89 days') WHERE id = %s", (recent_read,))
        self.db.execute("UPDATE notifications SET created_at = datetime('now', '-200 days') WHERE id = %s", (old_unread,))

        summary = send_due_reminders()

        self.assertEqual(summary["notifications_removed"], 1)
        self.assertEqual([row["title"] for row in self.notifications_for(MEMBER_ONE)], ["Recently read", "Old but unread"])


class MailerTests(unittest.TestCase):
    def test_without_smtp_the_email_is_printed(self):
        with patch.dict(os.environ, {"SMTP_HOST": ""}), patch("builtins.print") as printed:
            self.assertTrue(send_email("someone@example.com", "Hello", "Body text"))
        self.assertIn("Body text", printed.call_args.args[0])

    def test_sends_through_the_configured_server(self):
        settings = {"SMTP_HOST": "smtp.example.com", "SMTP_PORT": "2525", "SMTP_USER": "mailer", "SMTP_PASSWORD": "secret",
                    "SMTP_FROM": "", "SMTP_USE_TLS": "true"}
        server = MagicMock()
        with patch.dict(os.environ, settings), patch("config.mailer.smtplib.SMTP") as smtp:
            smtp.return_value.__enter__.return_value = server
            self.assertTrue(send_email("someone@example.com", "Hello", "Body text"))
        smtp.assert_called_once_with("smtp.example.com", 2525, timeout=15)
        server.starttls.assert_called_once()
        server.login.assert_called_once_with("mailer", "secret")
        message = server.send_message.call_args.args[0]
        self.assertEqual((message["From"], message["To"], message["Subject"]), ("mailer", "someone@example.com", "Hello"))

    def test_a_server_error_returns_false(self):
        with patch.dict(os.environ, {"SMTP_HOST": "smtp.example.com"}), patch(
            "config.mailer.smtplib.SMTP", side_effect=OSError("connection refused")
        ), self.assertLogs("config.mailer", level="WARNING"):
            self.assertFalse(send_email("someone@example.com", "Hello", "Body text"))


if __name__ == "__main__":
    unittest.main()
