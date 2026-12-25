"""The deadlines service: one feed of what falls on each day.

It covers family events, open task due dates, document expiries, warranty and AMC end dates, and
scheduled maintenance visits. The calendar shows a month of it; notifications (module 8) and the
dashboard (module 9) are meant to read the same items for the days ahead.

Each item is {type, date, title, reference_id, details}. `reference_id` is the id of the record
`type` names (for warranty and AMC, the appliance), and `details` holds what that type needs to be
shown and linked.
"""
from config.constants import (
    CALENDAR_ITEM_APPLIANCE,
    CALENDAR_ITEM_DOCUMENT,
    CALENDAR_ITEM_EVENT,
    CALENDAR_ITEM_MAINTENANCE,
    CALENDAR_ITEM_TASK,
    CALENDAR_ITEM_TYPES,
    MAINTENANCE_STATUS_SCHEDULED,
    TASK_STATUS_COMPLETED,
)
from config.db import get_db
from config.expiry import as_date_text
from models.event_model import event_occurrences
from models.maintenance_model import TASK_TITLE_FORMAT
from models.task_model import tasks_visible_to

# Items on one day: events first, then deadlines in the order of CALENDAR_ITEM_TYPES.
TYPE_ORDER = {item_type: index for index, item_type in enumerate(CALENDAR_ITEM_TYPES)}

COVER_WARRANTY = "warranty"
COVER_AMC = "amc"
COVER_COLUMNS = {COVER_WARRANTY: "warranty_end_date", COVER_AMC: "amc_end_date"}
COVER_TITLE_FORMAT = {COVER_WARRANTY: "{name} warranty ends", COVER_AMC: "{name} AMC ends"}


def _item(item_type, day, title, reference_id, details):
    return {"type": item_type, "date": as_date_text(day), "title": title, "reference_id": reference_id, "details": details}


def _event_items(db, family_id, start, end):
    return [
        _item(CALENDAR_ITEM_EVENT, day, event["title"], event["id"], event)
        for day, event in event_occurrences(db, family_id, start, end)
    ]


def _task_items(db, family_id, user, start, end):
    visibility_sql, visibility_params = tasks_visible_to(user)
    rows = db.fetch_all(
        "SELECT t.id, t.title, t.due_date, t.status, t.priority, t.assigned_to, assignee.full_name AS assigned_name "
        "FROM tasks t LEFT JOIN users assignee ON assignee.id = t.assigned_to "
        "WHERE t.family_id = %s AND t.status != %s AND t.due_date BETWEEN %s AND %s "
        # An automatic task is due on its document's expiry or its visit's date, which show already.
        "AND t.document_id IS NULL AND t.maintenance_id IS NULL" + visibility_sql,
        (family_id, TASK_STATUS_COMPLETED, start.isoformat(), end.isoformat(), *visibility_params),
    )
    return [
        _item(
            CALENDAR_ITEM_TASK,
            row["due_date"],
            row["title"],
            row["id"],
            {
                "status": row["status"],
                "priority": row["priority"],
                "assigned_to": row["assigned_to"],
                "assigned_name": row["assigned_name"],
            },
        )
        for row in rows
    ]


def _document_items(db, family_id, start, end):
    rows = db.fetch_all(
        "SELECT d.id, d.title, d.category, d.expiry_date, owner.full_name AS owner_name "
        "FROM documents d LEFT JOIN users owner ON owner.id = d.owner_id "
        "WHERE d.family_id = %s AND d.expiry_date BETWEEN %s AND %s",
        (family_id, start.isoformat(), end.isoformat()),
    )
    return [
        _item(
            CALENDAR_ITEM_DOCUMENT,
            row["expiry_date"],
            f"{row['title']} expires",
            row["id"],
            {"name": row["title"], "category": row["category"], "owner_name": row["owner_name"]},
        )
        for row in rows
    ]


def _appliance_items(db, family_id, start, end):
    window = (start.isoformat(), end.isoformat())
    rows = db.fetch_all(
        "SELECT a.id, a.name, a.warranty_end_date, a.amc_end_date FROM appliances a WHERE a.family_id = %s "
        "AND (a.warranty_end_date BETWEEN %s AND %s OR a.amc_end_date BETWEEN %s AND %s)",
        (family_id, *window, *window),
    )
    return [
        _item(
            CALENDAR_ITEM_APPLIANCE,
            row[column],
            COVER_TITLE_FORMAT[cover].format(name=row["name"]),
            row["id"],
            {"name": row["name"], "cover": cover},
        )
        for row in rows
        for cover, column in COVER_COLUMNS.items()
        if row[column] and window[0] <= as_date_text(row[column]) <= window[1]
    ]


def _maintenance_items(db, family_id, start, end):
    rows = db.fetch_all(
        "SELECT m.id, m.appliance_id, m.maintenance_type, m.maintenance_date, m.service_provider, "
        "a.name AS appliance_name FROM maintenance_records m JOIN appliances a ON a.id = m.appliance_id "
        "WHERE a.family_id = %s AND m.status = %s AND m.maintenance_date BETWEEN %s AND %s",
        (family_id, MAINTENANCE_STATUS_SCHEDULED, start.isoformat(), end.isoformat()),
    )
    return [
        _item(
            CALENDAR_ITEM_MAINTENANCE,
            row["maintenance_date"],
            TASK_TITLE_FORMAT[row["maintenance_type"]].format(appliance=row["appliance_name"]),
            row["id"],
            {
                "appliance_id": row["appliance_id"],
                "appliance_name": row["appliance_name"],
                "maintenance_type": row["maintenance_type"],
                "service_provider": row["service_provider"] or "",
            },
        )
        for row in rows
    ]


def _sort_key(item):
    event_time = item["details"].get("event_time") if item["type"] == CALENDAR_ITEM_EVENT else None
    # All-day events sort before timed ones on the same day.
    return (item["date"], TYPE_ORDER[item["type"]], event_time or "", item["title"].lower(), item["reference_id"])


def calendar_items(family_id, user, start, end):
    """Every item from `start` to `end` (dates, inclusive) that `user` may see, in day order.

    Members see only the tasks they do or added, as in Tasks; everything else is family-wide.
    """
    db = get_db()
    try:
        items = [
            *_event_items(db, family_id, start, end),
            *_task_items(db, family_id, user, start, end),
            *_document_items(db, family_id, start, end),
            *_appliance_items(db, family_id, start, end),
            *_maintenance_items(db, family_id, start, end),
        ]
    finally:
        db.close()
    return sorted(items, key=_sort_key)
