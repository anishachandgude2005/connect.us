from datetime import date, timedelta

from config.constants import (
    NOTIFICATION_STATUS_READ,
    NOTIFICATION_STATUS_UNREAD,
    NOTIFICATION_TITLE_MAX_LENGTH,
    NOTIFICATION_TYPE_EVENT,
    NOTIFICATION_TYPES,
)
from config.db import get_db
from config.expiry import as_date_text
from config.pagination import fetch_page
from config.timestamps import to_utc_iso, utc_timestamp_days_ago
from models.event_model import occurrences_between

NOTIFICATION_SELECT = (
    "SELECT id, title, message, notification_type, status, reference_id, created_at, read_at"
)
# Long enough to reach a yearly event's next date from any day.
NEXT_EVENT_DATE_SEARCH_DAYS = 366


def serialize_notification(row, event_date=None):
    return {
        "id": row["id"],
        "title": row["title"],
        "message": row["message"],
        "notification_type": row["notification_type"],
        "status": row["status"],
        "reference_id": row["reference_id"],
        # The date an Event reminder is about, so its link opens that day; None for other types.
        "event_date": event_date,
        "created_at": to_utc_iso(row["created_at"]),
        "read_at": to_utc_iso(row["read_at"]),
    }


def _event_dates(db, rows):
    """{notification id: 'YYYY-MM-DD'} for the Event reminders among `rows`.

    A reminder stores only its event, so the date is the event's first one on or after the day
    before the reminder was sent: created_at is UTC, and the job's local "today" can be a day
    behind it. A yearly event's dates are a year apart, so that is the date the reminder meant.
    There is none once the event is deleted or moved into the past.
    """
    event_rows = [row for row in rows if row["notification_type"] == NOTIFICATION_TYPE_EVENT and row["reference_id"]]
    if not event_rows:
        return {}
    event_ids = sorted({row["reference_id"] for row in event_rows})
    events = {
        event["id"]: event
        for event in db.fetch_all(
            f"SELECT id, event_date, is_recurring_yearly FROM events WHERE id IN ({', '.join(['%s'] * len(event_ids))})",
            tuple(event_ids),
        )
    }
    dates = {}
    for row in event_rows:
        event = events.get(row["reference_id"])
        if not event:
            continue
        start = date.fromisoformat(as_date_text(row["created_at"])) - timedelta(days=1)
        end = start + timedelta(days=NEXT_EVENT_DATE_SEARCH_DAYS)
        occurrences = occurrences_between(event["event_date"], event["is_recurring_yearly"], start, end)
        if occurrences:
            dates[row["id"]] = occurrences[0].isoformat()
    return dates


def _serialize_all(db, rows):
    event_dates = _event_dates(db, rows)
    return [serialize_notification(row, event_dates.get(row["id"])) for row in rows]


def create_notification(db, user_id, notification_type, title, message, reference_id=None):
    """Add an unread notification in the caller's transaction, so it exists only if the change it reports is saved."""
    if notification_type not in NOTIFICATION_TYPES:
        raise ValueError(f"Unknown notification type: {notification_type}")
    db.execute(
        "INSERT INTO notifications (user_id, title, message, notification_type, status, reference_id) "
        "VALUES (%s, %s, %s, %s, %s, %s)",
        (user_id, title[:NOTIFICATION_TITLE_MAX_LENGTH], message, notification_type, NOTIFICATION_STATUS_UNREAD, reference_id),
    )


def _unread_count(db, user_id):
    row = db.fetch_one(
        "SELECT COUNT(*) AS total FROM notifications WHERE user_id = %s AND status = %s",
        (user_id, NOTIFICATION_STATUS_UNREAD),
    )
    return row["total"]


def list_notifications(user_id, list_params, *, status=None):
    """Returns (notifications, pagination): only the user's own."""
    from_sql = " FROM notifications WHERE user_id = %s"
    params = (user_id,)
    if status:
        from_sql += " AND status = %s"
        params += (status,)
    db = get_db()
    try:
        rows, pagination = fetch_page(
            db, select_sql=NOTIFICATION_SELECT, from_sql=from_sql, params=params, list_params=list_params
        )
        return _serialize_all(db, rows), pagination
    finally:
        db.close()


def unread_count(user_id):
    db = get_db()
    try:
        return _unread_count(db, user_id)
    finally:
        db.close()


def mark_notification_read(user_id, notification_id):
    """Returns the notification, or None when the user has none with that id. Reading it again keeps the first read_at."""
    db = get_db()
    try:
        with db.transaction():
            db.execute(
                "UPDATE notifications SET status = %s, read_at = CURRENT_TIMESTAMP "
                "WHERE id = %s AND user_id = %s AND status = %s",
                (NOTIFICATION_STATUS_READ, notification_id, user_id, NOTIFICATION_STATUS_UNREAD),
            )
            row = db.fetch_one(
                NOTIFICATION_SELECT + " FROM notifications WHERE id = %s AND user_id = %s",
                (notification_id, user_id),
            )
        return _serialize_all(db, [row])[0] if row else None
    finally:
        db.close()


def mark_all_notifications_read(user_id):
    db = get_db()
    try:
        db.execute(
            "UPDATE notifications SET status = %s, read_at = CURRENT_TIMESTAMP WHERE user_id = %s AND status = %s",
            (NOTIFICATION_STATUS_READ, user_id, NOTIFICATION_STATUS_UNREAD),
        )
    finally:
        db.close()


def remove_old_read_notifications(db, older_than_days):
    """Delete notifications read more than `older_than_days` ago; returns how many went."""
    cutoff = utc_timestamp_days_ago(older_than_days)
    condition = " FROM notifications WHERE status = %s AND read_at < %s"
    params = (NOTIFICATION_STATUS_READ, cutoff)
    removed = db.fetch_one("SELECT COUNT(*) AS total" + condition, params)["total"]
    if removed:
        db.execute("DELETE" + condition, params)
    return removed
