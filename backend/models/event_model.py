from datetime import date, datetime
from config.db import get_db

VALID_EVENT_TYPES = (
    "Birthday",
    "Anniversary",
    "Family Function",
    "Festival",
    "Other",
)


def _safe_date_for_year(year, month, day):
    """Return a valid date for `year`, falling back to Feb 28 for Feb 29 in non-leap years."""
    try:
        return date(year, month, day)
    except ValueError:
        if month == 2 and day == 29:
            return date(year, 2, 28)
        raise


def compute_occurrence(event_date_str, is_recurring_yearly, today=None):
    """Return (next_occurrence_str, days_until) without modifying the stored event_date."""
    if today is None:
        today = date.today()
    orig = datetime.strptime(str(event_date_str)[:10], "%Y-%m-%d").date()

    if not is_recurring_yearly:
        return orig.isoformat(), (orig - today).days

    candidate = _safe_date_for_year(today.year, orig.month, orig.day)
    if candidate < today:
        candidate = _safe_date_for_year(today.year + 1, orig.month, orig.day)
    return candidate.isoformat(), (candidate - today).days


def _enrich_event(row):
    if not row:
        return None
    row["event_date"] = str(row["event_date"])[:10]
    row["is_recurring_yearly"] = bool(row.get("is_recurring_yearly"))
    next_occ, days_until = compute_occurrence(
        row["event_date"], row["is_recurring_yearly"]
    )
    row["next_occurrence"] = next_occ
    row["days_until"] = days_until
    row["is_past"] = days_until < 0
    return row


def list_events(family_id, event_type=None):
    db = get_db()
    try:
        sql = "SELECT * FROM events WHERE family_id = %s"
        params = [family_id]
        if event_type and event_type != "All":
            sql += " AND event_type = %s"
            params.append(event_type)

        rows = db.fetch_all(sql, tuple(params))
        events = [_enrich_event(r) for r in rows]
        # Upcoming events first (0+ days_until ascending), then past events (most recent first)
        events.sort(
            key=lambda e: (1 if e["is_past"] else 0, e["days_until"] if not e["is_past"] else -e["days_until"])
        )
        return events
    finally:
        db.close()


def create_event(family_id, created_by, data):
    db = get_db()
    try:
        event_type = (data.get("event_type") or "Other").strip() or "Other"
        is_recurring = 1 if data.get("is_recurring_yearly") else 0
        event_id = db.execute(
            """
            INSERT INTO events (
                family_id, title, event_type, description,
                event_date, event_time, location, is_recurring_yearly, created_by
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                family_id,
                data["title"].strip(),
                event_type,
                (data.get("description") or "").strip(),
                data["event_date"].strip(),
                (data.get("event_time") or "").strip(),
                (data.get("location") or "").strip(),
                is_recurring,
                created_by,
            ),
        )
        row = db.fetch_one(
            "SELECT * FROM events WHERE id = %s AND family_id = %s",
            (event_id, family_id),
        )
        return _enrich_event(row)
    finally:
        db.close()


def update_event(family_id, event_id, data):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM events WHERE id = %s AND family_id = %s",
            (event_id, family_id),
        )
        if not existing:
            return None

        title = (data.get("title") if "title" in data else existing["title"]).strip()
        event_type = (
            data.get("event_type") if "event_type" in data else existing["event_type"]
        ).strip() or "Other"
        description = (
            (data.get("description") or "").strip()
            if "description" in data
            else existing["description"]
        )
        event_date = (
            data.get("event_date").strip()
            if "event_date" in data and data.get("event_date")
            else existing["event_date"]
        )
        event_time = (
            (data.get("event_time") or "").strip()
            if "event_time" in data
            else existing["event_time"]
        )
        location = (
            (data.get("location") or "").strip()
            if "location" in data
            else existing["location"]
        )
        is_recurring = (
            1 if data.get("is_recurring_yearly") else 0
            if "is_recurring_yearly" in data
            else existing["is_recurring_yearly"]
        )

        db.execute(
            """
            UPDATE events
            SET title = %s, event_type = %s, description = %s,
                event_date = %s, event_time = %s, location = %s,
                is_recurring_yearly = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """,
            (
                title,
                event_type,
                description,
                event_date,
                event_time,
                location,
                is_recurring,
                event_id,
                family_id,
            ),
        )
        row = db.fetch_one(
            "SELECT * FROM events WHERE id = %s AND family_id = %s",
            (event_id, family_id),
        )
        return _enrich_event(row)
    finally:
        db.close()


def delete_event(family_id, event_id):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT id FROM events WHERE id = %s AND family_id = %s",
            (event_id, family_id),
        )
        if not existing:
            return False
        db.execute(
            "DELETE FROM events WHERE id = %s AND family_id = %s",
            (event_id, family_id),
        )
        return True
    finally:
        db.close()
