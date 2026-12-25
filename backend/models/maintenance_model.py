from datetime import date

from config.constants import (
    MAINTENANCE_STATUS_CANCELLED,
    MAINTENANCE_STATUS_COMPLETED,
    MAINTENANCE_STATUS_OVERDUE,
    MAINTENANCE_STATUS_SCHEDULED,
    MAINTENANCE_TYPE_INSPECTION,
    MAINTENANCE_TYPE_REPAIR,
    MAINTENANCE_TYPE_ROUTINE_SERVICE,
    TASK_PRIORITY_HIGH,
    TASK_PRIORITY_MEDIUM,
    TASK_STATUS_COMPLETED,
)
from config.db import get_db
from config.expiry import as_date_text
from config.pagination import fetch_page
from config.timestamps import to_utc_iso
from models.auto_task_model import auto_task_assignee

# Outcomes other than success; the routes turn each into its HTTP error.
RECORD_NOT_FOUND = "not_found"
RECORD_NOT_SCHEDULED = "not_scheduled"
RECORD_CANCELLED = "cancelled"

RECORD_COLUMNS = ("maintenance_type", "maintenance_date", "service_provider", "contact_number", "cost", "notes")
RECORD_SELECT = """
    SELECT mr.id, mr.appliance_id, a.name AS appliance_name, mr.maintenance_type, mr.maintenance_date, mr.status, mr.completion_date, mr.cost,
           mr.service_provider, mr.contact_number, mr.notes, mr.created_by, mr.created_at, mr.updated_at
"""
RECORD_FROM = " FROM maintenance_records mr JOIN appliances a ON a.id = mr.appliance_id"

TASK_TITLE_FORMAT = {
    MAINTENANCE_TYPE_ROUTINE_SERVICE: "Service {appliance}",
    MAINTENANCE_TYPE_REPAIR: "Repair {appliance}",
    MAINTENANCE_TYPE_INSPECTION: "Inspect {appliance}",
}
# The tasks module still shows a category; it goes when tasks are rebuilt (plan, module 6).
TASK_CATEGORY = "Appliance Service"


def display_status(status, maintenance_date, today=None):
    """The stored status, except that a Scheduled visit whose date has passed shows as Overdue."""
    is_past = maintenance_date and as_date_text(maintenance_date) < (today or date.today()).isoformat()
    return MAINTENANCE_STATUS_OVERDUE if status == MAINTENANCE_STATUS_SCHEDULED and is_past else status


def _display_status_filter(status, today):
    if status in (MAINTENANCE_STATUS_SCHEDULED, MAINTENANCE_STATUS_OVERDUE):
        comparison = ">=" if status == MAINTENANCE_STATUS_SCHEDULED else "<"
        return f" AND mr.status = %s AND mr.maintenance_date {comparison} %s", (MAINTENANCE_STATUS_SCHEDULED, today)
    return " AND mr.status = %s", (status,)


def serialize_record(row):
    maintenance_date = as_date_text(row["maintenance_date"])
    return {
        "id": row["id"],
        "appliance_id": row["appliance_id"],
        "appliance_name": row["appliance_name"],
        "maintenance_type": row["maintenance_type"],
        "maintenance_date": maintenance_date,
        "status": row["status"],
        "display_status": display_status(row["status"], maintenance_date),
        "completion_date": as_date_text(row["completion_date"]),
        # MySQL returns Decimal and SQLite a float; JSON carries a number either way.
        "cost": float(row["cost"]) if row["cost"] is not None else None,
        "service_provider": row.get("service_provider") or "",
        "contact_number": row.get("contact_number") or "",
        "notes": row.get("notes") or "",
        "created_by": row["created_by"],
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def _fetch_record(db, family_id, record_id):
    return db.fetch_one(RECORD_SELECT + RECORD_FROM + " WHERE mr.id = %s AND a.family_id = %s", (record_id, family_id))


def _appliance_in_family(db, family_id, appliance_id):
    return db.fetch_one("SELECT id FROM appliances WHERE id = %s AND family_id = %s", (appliance_id, family_id))


def sync_maintenance_task(db, family_id, record, actor_id):
    """Keep a record's one task in step: open while Scheduled, done when Completed, gone when Cancelled.

    A task someone already completed from Tasks is left as it is. A deleted task comes back the
    next time the record is saved while still Scheduled.
    """
    task = db.fetch_one("SELECT id, status FROM tasks WHERE maintenance_id = %s", (record["id"],))
    is_open_task = task is not None and task["status"] != TASK_STATUS_COMPLETED

    if record["status"] == MAINTENANCE_STATUS_CANCELLED:
        if is_open_task:
            db.execute("DELETE FROM tasks WHERE id = %s", (task["id"],))
        return
    if record["status"] == MAINTENANCE_STATUS_COMPLETED:
        if is_open_task:
            db.execute(
                "UPDATE tasks SET status = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (TASK_STATUS_COMPLETED, task["id"]),
            )
        return
    if task and not is_open_task:
        return

    # The person who registered the appliance looks after it; an admin does once they leave.
    appliance = db.fetch_one("SELECT created_by FROM appliances WHERE id = %s", (record["appliance_id"],))
    assignee = auto_task_assignee(db, family_id, appliance["created_by"])
    provider = ", ".join(filter(None, (record["service_provider"], record["contact_number"])))
    details = (
        TASK_TITLE_FORMAT[record["maintenance_type"]].format(appliance=record["appliance_name"]),
        f"{record['maintenance_type']} for {record['appliance_name']} on {record['maintenance_date']}."
        + (f" Provider: {provider}." if provider else ""),
        assignee["id"] if assignee else None,
        assignee["full_name"] if assignee else "",
        TASK_PRIORITY_HIGH if record["display_status"] == MAINTENANCE_STATUS_OVERDUE else TASK_PRIORITY_MEDIUM,
        record["maintenance_date"],
    )
    if task:
        db.execute(
            """
            UPDATE tasks SET title = %s, description = %s, assigned_to = %s, assigned_name = %s,
                             priority = %s, due_date = %s, updated_at = CURRENT_TIMESTAMP
            WHERE id = %s
            """,
            (*details, task["id"]),
        )
        return
    db.execute(
        """
        INSERT INTO tasks (
            title, description, assigned_to, assigned_name, priority, due_date,
            family_id, created_by, category, maintenance_id, is_auto_generated
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 1)
        """,
        (*details, family_id, actor_id, TASK_CATEGORY, record["id"]),
    )


def sync_appliance_tasks(db, family_id, appliance_id, actor_id):
    """After an appliance changes (name, or who registered it), refresh its scheduled visits' tasks."""
    rows = db.fetch_all(
        RECORD_SELECT + RECORD_FROM + " WHERE mr.appliance_id = %s AND a.family_id = %s AND mr.status = %s",
        (appliance_id, family_id, MAINTENANCE_STATUS_SCHEDULED),
    )
    for row in rows:
        sync_maintenance_task(db, family_id, serialize_record(row), actor_id)


def release_maintenance_tasks(db, record_filter_sql, params):
    """Before records are deleted: drop their open tasks and unlink completed ones, which stay as history."""
    record_ids = f"SELECT id FROM maintenance_records WHERE {record_filter_sql}"
    db.execute(
        f"DELETE FROM tasks WHERE is_auto_generated = 1 AND status != %s AND maintenance_id IN ({record_ids})",
        (TASK_STATUS_COMPLETED, *params),
    )
    db.execute(f"UPDATE tasks SET maintenance_id = NULL WHERE maintenance_id IN ({record_ids})", params)


def list_maintenance_records(family_id, appliance_id, list_params, *, status=None, maintenance_type=None):
    """Returns (records, pagination), or None when the appliance is not in the family."""
    db = get_db()
    try:
        if not _appliance_in_family(db, family_id, appliance_id):
            return None
        from_sql = RECORD_FROM + " WHERE mr.appliance_id = %s AND a.family_id = %s"
        params = (appliance_id, family_id)
        if status:
            status_sql, status_params = _display_status_filter(status, date.today().isoformat())
            from_sql += status_sql
            params += status_params
        if maintenance_type:
            from_sql += " AND mr.maintenance_type = %s"
            params += (maintenance_type,)
        rows, pagination = fetch_page(
            db, select_sql=RECORD_SELECT, from_sql=from_sql, params=params, list_params=list_params
        )
        return [serialize_record(row) for row in rows], pagination
    finally:
        db.close()


def create_maintenance_record(family_id, appliance_id, actor_id, details):
    """`details` holds RECORD_COLUMNS plus `status` (Scheduled or Completed) and `completion_date`.

    Returns the record, or None when the appliance is not in the family.
    """
    db = get_db()
    try:
        with db.transaction():
            if not _appliance_in_family(db, family_id, appliance_id):
                return None
            is_completed = details["status"] == MAINTENANCE_STATUS_COMPLETED
            record_id = db.execute(
                f"INSERT INTO maintenance_records ({', '.join(RECORD_COLUMNS)}, status, completion_date, "
                f"appliance_id, created_by) VALUES ({', '.join(['%s'] * len(RECORD_COLUMNS))}, %s, %s, %s, %s)",
                (
                    *(details[column] for column in RECORD_COLUMNS),
                    details["status"],
                    (details["completion_date"] or date.today().isoformat()) if is_completed else None,
                    appliance_id,
                    actor_id,
                ),
            )
            record = serialize_record(_fetch_record(db, family_id, record_id))
            sync_maintenance_task(db, family_id, record, actor_id)
        return record
    finally:
        db.close()


def update_maintenance_record(family_id, record_id, actor_id, details):
    """Full replace of RECORD_COLUMNS; a completed record may also correct its completion date."""
    db = get_db()
    try:
        with db.transaction():
            existing = _fetch_record(db, family_id, record_id)
            if not existing:
                return RECORD_NOT_FOUND, None
            if existing["status"] == MAINTENANCE_STATUS_CANCELLED:
                return RECORD_CANCELLED, None
            completion_date = (
                (details["completion_date"] or existing["completion_date"])
                if existing["status"] == MAINTENANCE_STATUS_COMPLETED
                else None
            )
            assignments = ", ".join(f"{column} = %s" for column in RECORD_COLUMNS)
            db.execute(
                f"UPDATE maintenance_records SET {assignments}, completion_date = %s, "
                "updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (*(details[column] for column in RECORD_COLUMNS), completion_date, record_id),
            )
            record = serialize_record(_fetch_record(db, family_id, record_id))
            sync_maintenance_task(db, family_id, record, actor_id)
        return None, record
    finally:
        db.close()


def _change_scheduled_record(family_id, record_id, actor_id, assignments_sql, params):
    db = get_db()
    try:
        with db.transaction():
            existing = _fetch_record(db, family_id, record_id)
            if not existing:
                return RECORD_NOT_FOUND, None
            if existing["status"] != MAINTENANCE_STATUS_SCHEDULED:
                return RECORD_NOT_SCHEDULED, None
            db.execute(
                f"UPDATE maintenance_records SET {assignments_sql}, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
                (*params, record_id),
            )
            record = serialize_record(_fetch_record(db, family_id, record_id))
            sync_maintenance_task(db, family_id, record, actor_id)
        return None, record
    finally:
        db.close()


def complete_maintenance_record(family_id, record_id, actor_id, details):
    """Records what actually happened: `details` holds completion_date, cost, service_provider,
    contact_number and notes, replacing what was planned."""
    columns = ("cost", "service_provider", "contact_number", "notes")
    return _change_scheduled_record(
        family_id,
        record_id,
        actor_id,
        "status = %s, completion_date = %s, " + ", ".join(f"{column} = %s" for column in columns),
        (
            MAINTENANCE_STATUS_COMPLETED,
            details["completion_date"] or date.today().isoformat(),
            *(details[column] for column in columns),
        ),
    )


def cancel_maintenance_record(family_id, record_id, actor_id):
    return _change_scheduled_record(family_id, record_id, actor_id, "status = %s", (MAINTENANCE_STATUS_CANCELLED,))


def delete_maintenance_record(family_id, record_id):
    db = get_db()
    try:
        with db.transaction():
            if not _fetch_record(db, family_id, record_id):
                return False
            release_maintenance_tasks(db, "id = %s", (record_id,))
            db.execute("DELETE FROM maintenance_records WHERE id = %s", (record_id,))
        return True
    finally:
        db.close()
