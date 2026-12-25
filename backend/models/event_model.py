"""Family events. A yearly event repeats on its date (29 February falls on 28 February outside leap
years) and never shows before the date it was first added for."""
from datetime import date

from config.db import get_db
from config.expiry import as_date_text
from config.timestamps import to_utc_iso
from config.validation import ValidationError

# The fields a client sets; PUT replaces all of them.
EVENT_COLUMNS = (
    "title",
    "event_type",
    "description",
    "event_date",
    "event_time",
    "location",
    "is_recurring_yearly",
    "related_user_id",
)

EVENT_SELECT = """
    SELECT e.id, e.title, e.event_type, e.description, e.event_date, e.event_time, e.location,
           e.is_recurring_yearly, e.related_user_id, related.full_name AS related_user_name,
           e.created_by, creator.full_name AS created_by_name, e.created_at, e.updated_at
    FROM events e
    LEFT JOIN users related ON related.id = e.related_user_id
    LEFT JOIN users creator ON creator.id = e.created_by
"""


def _date_in_year(year, month, day):
    try:
        return date(year, month, day)
    except ValueError:
        return date(year, 2, 28)


def occurrences_between(event_date, is_recurring_yearly, start, end):
    """The dates from `start` to `end` (inclusive) that the event falls on."""
    first = date.fromisoformat(as_date_text(event_date))
    if not is_recurring_yearly:
        return [first] if start <= first <= end else []
    days = (_date_in_year(year, first.month, first.day) for year in range(max(start.year, first.year), end.year + 1))
    return [day for day in days if start <= day <= end and day >= first]


def next_occurrence(event_date, is_recurring_yearly, today=None):
    """The event's next date from today on; a one-off event that has passed keeps its own date."""
    today = today or date.today()
    first = date.fromisoformat(as_date_text(event_date))
    if not is_recurring_yearly or first >= today:
        return first
    this_year = _date_in_year(today.year, first.month, first.day)
    return this_year if this_year >= today else _date_in_year(today.year + 1, first.month, first.day)


def serialize_event(row, today=None):
    today = today or date.today()
    upcoming = next_occurrence(row["event_date"], row["is_recurring_yearly"], today)
    days_until = (upcoming - today).days
    return {
        "id": row["id"],
        "title": row["title"],
        "event_type": row["event_type"],
        "description": row["description"] or "",
        "event_date": as_date_text(row["event_date"]),
        "event_time": row["event_time"] or None,
        "location": row["location"] or "",
        "is_recurring_yearly": bool(row["is_recurring_yearly"]),
        "related_user_id": row["related_user_id"],
        "related_user_name": row.get("related_user_name"),
        "created_by": row["created_by"],
        "created_by_name": row.get("created_by_name"),
        # The legacy dashboard reads these three until module 9 replaces it.
        "next_occurrence": upcoming.isoformat(),
        "days_until": days_until,
        "is_past": days_until < 0,
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def _fetch_event(db, family_id, event_id):
    return db.fetch_one(EVENT_SELECT + " WHERE e.id = %s AND e.family_id = %s", (event_id, family_id))


def _check_related_user(db, family_id, user_id):
    if user_id and not db.fetch_one("SELECT id FROM users WHERE id = %s AND family_id = %s", (user_id, family_id)):
        raise ValidationError("Choose someone from your family.")


def list_events(family_id):
    """Every family event: upcoming ones soonest first, then past ones most recent first."""
    db = get_db()
    try:
        events = [serialize_event(row) for row in db.fetch_all(EVENT_SELECT + " WHERE e.family_id = %s", (family_id,))]
    finally:
        db.close()
    return sorted(events, key=lambda event: (event["is_past"], abs(event["days_until"]), event["id"]))


def event_occurrences(db, family_id, start, end):
    """(date, event) for each day from `start` to `end` that a family event falls on."""
    rows = db.fetch_all(
        EVENT_SELECT + " WHERE e.family_id = %s AND e.event_date <= %s AND (e.is_recurring_yearly = 1 OR e.event_date >= %s)",
        (family_id, end.isoformat(), start.isoformat()),
    )
    return [
        (day, serialize_event(row))
        for row in rows
        for day in occurrences_between(row["event_date"], row["is_recurring_yearly"], start, end)
    ]


def create_event(family_id, created_by, details):
    """`details` holds EVENT_COLUMNS, already validated."""
    db = get_db()
    try:
        _check_related_user(db, family_id, details["related_user_id"])
        event_id = db.execute(
            f"INSERT INTO events (family_id, created_by, {', '.join(EVENT_COLUMNS)}) "
            f"VALUES (%s, %s, {', '.join(['%s'] * len(EVENT_COLUMNS))})",
            (family_id, created_by, *(details[column] for column in EVENT_COLUMNS)),
        )
        return serialize_event(_fetch_event(db, family_id, event_id))
    finally:
        db.close()


def update_event(family_id, event_id, details):
    """Replaces every field in EVENT_COLUMNS; None when the family has no such event."""
    db = get_db()
    try:
        if not _fetch_event(db, family_id, event_id):
            return None
        _check_related_user(db, family_id, details["related_user_id"])
        assignments = ", ".join(f"{column} = %s" for column in EVENT_COLUMNS)
        db.execute(
            f"UPDATE events SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND family_id = %s",
            (*(details[column] for column in EVENT_COLUMNS), event_id, family_id),
        )
        return serialize_event(_fetch_event(db, family_id, event_id))
    finally:
        db.close()


def delete_event(family_id, event_id):
    db = get_db()
    try:
        if not _fetch_event(db, family_id, event_id):
            return False
        db.execute("DELETE FROM events WHERE id = %s AND family_id = %s", (event_id, family_id))
        return True
    finally:
        db.close()
