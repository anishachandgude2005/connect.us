"""The daily job behind `flask --app app send-reminders`. Running it twice in a day sends nothing new."""
from datetime import date, timedelta

from config.constants import (
    ACCOUNT_STATUS_ACTIVE,
    EMAIL_STATUS_FAILED,
    EMAIL_STATUS_PENDING,
    EMAIL_STATUS_SENT,
    NOTIFICATION_TYPE_TASK,
    REMINDER_ALERTS,
    TASK_STATUS_COMPLETED,
)
from config.db import get_db, is_unique_constraint_error
from config.expiry import days_until, format_display_date
from config.mailer import app_link, send_email
from models.document_model import sync_missing_renewal_tasks
from models.notification_model import create_notification

# Open tasks due within the longest alert window, with an assignee who can receive email.
DUE_TASKS_SQL = """
    SELECT t.id, t.title, t.due_date, t.assigned_to, u.email, u.full_name
    FROM tasks t
    JOIN users u ON u.id = t.assigned_to AND u.family_id = t.family_id
    WHERE t.status != %s AND t.due_date >= %s AND t.due_date <= %s
      AND u.is_verified = 1 AND u.account_status = %s
    ORDER BY t.due_date, t.id
"""
DUE_PHRASES = {0: "today", 1: "tomorrow"}


def reminder_alert(days_left):
    """The most urgent alert a task due in `days_left` days has reached, or None.

    Only that one goes out, so a task added 10 days before it is due gets the 15-day alert, then the 7-day one.
    """
    if days_left is None or days_left < 0:
        return None
    return next((REMINDER_ALERTS[days] for days in sorted(REMINDER_ALERTS) if days_left <= days), None)


def _due_phrase(days_left):
    return DUE_PHRASES.get(days_left, f"in {days_left} days")


def _start_alert(db, task, alert_type, days_left):
    """Returns (email log id to send under, whether the assignee was notified), or (None, False) once it was sent.

    The first time an alert comes due it also notifies the assignee in the app; retrying a failed email does not.
    """
    try:
        with db.transaction():
            log = db.fetch_one(
                "SELECT id, delivery_status FROM email_logs WHERE task_id = %s AND user_id = %s AND alert_type = %s",
                (task["id"], task["assigned_to"], alert_type),
            )
            if log:
                return (None if log["delivery_status"] == EMAIL_STATUS_SENT else log["id"]), False
            log_id = db.execute(
                "INSERT INTO email_logs (task_id, user_id, alert_type, delivery_status) VALUES (%s, %s, %s, %s)",
                (task["id"], task["assigned_to"], alert_type, EMAIL_STATUS_PENDING),
            )
            create_notification(
                db,
                task["assigned_to"],
                NOTIFICATION_TYPE_TASK,
                f"Reminder: {task['title']}",
                f"Due {_due_phrase(days_left)}, on {format_display_date(task['due_date'])}.",
                reference_id=task["id"],
            )
            return log_id, True
    except Exception as error:
        # Another run claimed this alert between the lookup and the insert.
        if is_unique_constraint_error(error):
            return None, False
        raise


def _send_alert_email(task, days_left):
    first_name = (task["full_name"] or "").split(" ")[0]
    # The same address as the frontend's taskPath: tasks have no page of their own.
    link = app_link(f"/tasks?id={task['id']}")
    body = (
        f"Hi {first_name},\n\n"
        f"\"{task['title']}\" is due {_due_phrase(days_left)}, on {format_display_date(task['due_date'])}.\n"
        + (f"\nOpen it in Connect.us: {link}\n" if link else "")
    )
    return send_email(task["email"], f"Reminder: {task['title']} is due {_due_phrase(days_left)}", body)


def send_due_reminders():
    """Add missing renewal tasks, then email and notify the assignee of each open task an alert has come due for.

    Returns counts of what it did, for the command's output.
    """
    summary = {"renewal_tasks": 0, "emails_sent": 0, "emails_failed": 0, "notifications": 0}
    today = date.today()
    db = get_db()
    try:
        with db.transaction():
            summary["renewal_tasks"] = sync_missing_renewal_tasks(db)

        tasks = db.fetch_all(
            DUE_TASKS_SQL,
            (
                TASK_STATUS_COMPLETED,
                today.isoformat(),
                (today + timedelta(days=max(REMINDER_ALERTS))).isoformat(),
                ACCOUNT_STATUS_ACTIVE,
            ),
        )
        for task in tasks:
            days_left = days_until(task["due_date"], today)
            alert_type = reminder_alert(days_left)
            log_id, notified = _start_alert(db, task, alert_type, days_left)
            summary["notifications"] += int(notified)
            if not log_id:
                continue
            # Sent outside any transaction: a slow mail server must not hold the database.
            delivered = _send_alert_email(task, days_left)
            db.execute(
                "UPDATE email_logs SET delivery_status = %s, sent_at = CURRENT_TIMESTAMP WHERE id = %s",
                (EMAIL_STATUS_SENT if delivered else EMAIL_STATUS_FAILED, log_id),
            )
            summary["emails_sent" if delivered else "emails_failed"] += 1
        return summary
    finally:
        db.close()
