"""The dashboard in one read: counts, today's agenda, upcoming dates, the viewer's tasks and recent activity.

Every count uses the same rule as the page its card links to, so the number matches the filtered list.
"""
from datetime import date, timedelta

from config.constants import (
    ACTIVITY_PURCHASE,
    CALENDAR_ITEM_APPLIANCE,
    CALENDAR_ITEM_DOCUMENT,
    CALENDAR_ITEM_EVENT,
    CALENDAR_ITEM_MAINTENANCE,
    CALENDAR_ITEM_TASK,
    DASHBOARD_ACTIVITY_LIMIT,
    DASHBOARD_LIST_LIMIT,
    DASHBOARD_UPCOMING_DAYS,
    EXPIRY_STATUS_EXPIRING_SOON,
    PURCHASE_STATUS_APPROVED,
    PURCHASE_STATUS_BOUGHT,
    PURCHASE_STATUS_PENDING,
    PURCHASE_STATUS_REJECTED,
    TASK_STATUS_COMPLETED,
    TASK_STATUS_OVERDUE,
)
from config.db import get_db
from config.expiry import expiry_window
from config.timestamps import to_utc_iso
from models.appliance_model import count_service_due
from models.calendar_model import calendar_items
from models.document_model import document_summary
from models.event_model import event_occurrences
from models.purchase_model import purchase_summary
from models.task_model import PRIORITY_RANK_SQL, TASK_FROM, TASK_SELECT, serialize_task, task_summary, tasks_visible_to

PURCHASE_HANDLED_VERBS = {
    PURCHASE_STATUS_APPROVED: "approved",
    PURCHASE_STATUS_REJECTED: "turned down",
    PURCHASE_STATUS_BOUGHT: "bought",
}


def _counts(db, family_id, visibility, window):
    tasks = task_summary(db, family_id, *visibility, window["today"])
    members = db.fetch_one("SELECT COUNT(*) AS total FROM users WHERE family_id = %s", (family_id,))
    return {
        "members": int(members["total"] or 0),
        "documents_expiring": document_summary(db, family_id, window)[EXPIRY_STATUS_EXPIRING_SOON],
        "open_tasks": tasks["total"] - tasks[TASK_STATUS_COMPLETED],
        "overdue_tasks": tasks[TASK_STATUS_OVERDUE],
        "appliances_service_due": count_service_due(db, family_id, window),
        "pending_purchases": purchase_summary(db, family_id)[PURCHASE_STATUS_PENDING],
    }


def _agenda(db, family_id, visibility, today):
    visibility_sql, visibility_params = visibility
    due_today = db.fetch_one(
        f"SELECT COUNT(*) AS total FROM tasks t WHERE t.family_id = %s{visibility_sql} AND t.status != %s AND t.due_date = %s",
        (family_id, *visibility_params, TASK_STATUS_COMPLETED, today.isoformat()),
    )
    return {
        "events_today": len(event_occurrences(db, family_id, today, today)),
        "tasks_due_today": int(due_today["total"] or 0),
    }


def _my_tasks(db, family_id, user):
    """Open tasks assigned to the viewer: dated ones soonest first, then the rest, most urgent first."""
    from_sql = TASK_FROM + " WHERE t.family_id = %s AND t.assigned_to = %s AND t.status != %s"
    params = (family_id, user["id"], TASK_STATUS_COMPLETED)
    total = db.fetch_one("SELECT COUNT(*) AS total" + from_sql, params)["total"]
    rows = db.fetch_all(
        TASK_SELECT + from_sql
        + f" ORDER BY CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date, {PRIORITY_RANK_SQL}, t.id LIMIT %s",
        (*params, DASHBOARD_LIST_LIMIT),
    )
    return {"tasks": [serialize_task(row) for row in rows], "total": int(total or 0)}


def _activity_sources(family_id, visibility):
    """(type, SQL, params, describe) per kind of change. Each SQL selects reference_id, at and what describe reads."""
    visibility_sql, visibility_params = visibility
    return (
        (
            CALENDAR_ITEM_TASK,
            "SELECT t.id AS reference_id, t.created_at AS at, t.title, u.full_name AS actor FROM tasks t "
            f"JOIN users u ON u.id = t.created_by WHERE t.family_id = %s{visibility_sql}",
            (family_id, *visibility_params),
            lambda row: f"{row['actor']} added the task “{row['title']}”",
        ),
        (
            # LEFT JOIN: completed_by is empty once that person's account is deleted.
            CALENDAR_ITEM_TASK,
            "SELECT t.id AS reference_id, t.completed_at AS at, t.title, u.full_name AS actor FROM tasks t "
            f"LEFT JOIN users u ON u.id = t.completed_by WHERE t.family_id = %s AND t.completed_at IS NOT NULL{visibility_sql}",
            (family_id, *visibility_params),
            lambda row: f"{row['actor']} completed “{row['title']}”" if row["actor"] else f"“{row['title']}” was completed",
        ),
        (
            CALENDAR_ITEM_DOCUMENT,
            "SELECT d.id AS reference_id, d.created_at AS at, d.title, u.full_name AS actor FROM documents d "
            "JOIN users u ON u.id = d.created_by WHERE d.family_id = %s",
            (family_id,),
            lambda row: f"{row['actor']} added the document “{row['title']}”",
        ),
        (
            ACTIVITY_PURCHASE,
            "SELECT p.id AS reference_id, p.created_at AS at, p.item_name, u.full_name AS actor FROM purchase_requests p "
            "JOIN users u ON u.id = p.requested_by WHERE p.family_id = %s",
            (family_id,),
            lambda row: f"{row['actor']} asked for “{row['item_name']}”",
        ),
        (
            ACTIVITY_PURCHASE,
            "SELECT p.id AS reference_id, p.handled_at AS at, p.item_name, p.status, u.full_name AS actor "
            "FROM purchase_requests p JOIN users u ON u.id = p.handled_by WHERE p.family_id = %s AND p.handled_at IS NOT NULL",
            (family_id,),
            lambda row: f"{row['actor']} {PURCHASE_HANDLED_VERBS[row['status']]} “{row['item_name']}”",
        ),
        (
            CALENDAR_ITEM_EVENT,
            "SELECT e.id AS reference_id, e.created_at AS at, e.title, u.full_name AS actor FROM events e "
            "JOIN users u ON u.id = e.created_by WHERE e.family_id = %s",
            (family_id,),
            lambda row: f"{row['actor']} added the event “{row['title']}”",
        ),
        (
            CALENDAR_ITEM_APPLIANCE,
            "SELECT a.id AS reference_id, a.created_at AS at, a.name, u.full_name AS actor FROM appliances a "
            "JOIN users u ON u.id = a.created_by WHERE a.family_id = %s",
            (family_id,),
            lambda row: f"{row['actor']} added the appliance “{row['name']}”",
        ),
        (
            # reference_id is the appliance: its page holds the visit history.
            CALENDAR_ITEM_MAINTENANCE,
            "SELECT a.id AS reference_id, mr.created_at AS at, mr.maintenance_type, a.name, u.full_name AS actor "
            "FROM maintenance_records mr JOIN appliances a ON a.id = mr.appliance_id "
            "JOIN users u ON u.id = mr.created_by WHERE a.family_id = %s",
            (family_id,),
            lambda row: f"{row['actor']} added a {row['maintenance_type'].lower()} visit for “{row['name']}”",
        ),
    )


def _recent_activity(db, family_id, visibility):
    """The newest changes across the family, from the timestamps each record already keeps."""
    activity = []
    for activity_type, sql, params, describe in _activity_sources(family_id, visibility):
        rows = db.fetch_all(sql + " ORDER BY at DESC LIMIT %s", (*params, DASHBOARD_ACTIVITY_LIMIT))
        activity.extend(
            {"type": activity_type, "summary": describe(row), "reference_id": row["reference_id"], "at": to_utc_iso(row["at"])}
            for row in rows
        )
    activity.sort(key=lambda item: item["at"], reverse=True)
    return activity[:DASHBOARD_ACTIVITY_LIMIT]


def get_dashboard(family_id, user):
    today = date.today()
    window = expiry_window(today)
    visibility = tasks_visible_to(user)
    upcoming = calendar_items(family_id, user, today, today + timedelta(days=DASHBOARD_UPCOMING_DAYS))
    db = get_db()
    try:
        return {
            "counts": _counts(db, family_id, visibility, window),
            "agenda": _agenda(db, family_id, visibility, today),
            "upcoming": {"items": upcoming[:DASHBOARD_LIST_LIMIT], "total": len(upcoming)},
            "my_tasks": _my_tasks(db, family_id, user),
            "recent_activity": _recent_activity(db, family_id, visibility),
        }
    finally:
        db.close()
