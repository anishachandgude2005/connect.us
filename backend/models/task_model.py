from datetime import date

from config.constants import (
    NOTIFICATION_TYPE_TASK,
    PRIORITY_HIGH,
    PRIORITY_MEDIUM,
    ROLE_ADMIN,
    TASK_ORIGIN_AUTO,
    TASK_STATUS_COMPLETED,
    TASK_STATUS_IN_PROGRESS,
    TASK_STATUS_OPEN,
    TASK_STATUS_OVERDUE,
    TASK_STATUS_PENDING,
    TASK_STATUSES,
)
from config.db import get_db
from config.expiry import as_date_text, days_until, format_display_date
from config.pagination import fetch_page, search_filter
from config.timestamps import to_utc_iso
from config.validation import ValidationError
from models.family_model import check_assignable_member
from models.notification_model import create_notification

# Outcomes returned with (outcome, task); routes map each one to an error response.
TASK_NOT_FOUND = "not_found"
TASK_NOT_CREATOR = "not_creator"
TASK_NOT_ASSIGNEE = "not_assignee"
TASK_AUTO_LOCKED = "auto_locked"
TASK_ASSIGNEE_LOCKED = "assignee_locked"

LINK_DOCUMENT = "document"
LINK_MAINTENANCE = "maintenance"

TASK_SEARCH_COLUMNS = ("t.title", "t.description")
TASK_SELECT = """
    SELECT t.id, t.title, t.description, t.status, t.priority, t.due_date, t.completed_at,
           t.completed_by, completer.full_name AS completed_by_name,
           t.assigned_to, assignee.full_name AS assigned_name,
           t.created_by, creator.full_name AS created_by_name,
           t.is_auto_generated, t.document_id, d.title AS document_title,
           t.maintenance_id, mr.appliance_id, a.name AS appliance_name,
           t.created_at, t.updated_at
"""
TASK_FROM = """
    FROM tasks t
    LEFT JOIN users assignee ON assignee.id = t.assigned_to
    LEFT JOIN users creator ON creator.id = t.created_by
    LEFT JOIN users completer ON completer.id = t.completed_by
    LEFT JOIN documents d ON d.id = t.document_id
    LEFT JOIN maintenance_records mr ON mr.id = t.maintenance_id
    LEFT JOIN appliances a ON a.id = mr.appliance_id
"""
TASK_COLUMNS = ("title", "description", "assigned_to", "priority", "due_date")
# Open and past its due date; takes today's ISO date as its one parameter.
OVERDUE_SQL = f"(t.status != '{TASK_STATUS_COMPLETED}' AND t.due_date IS NOT NULL AND t.due_date < %s)"
# Ranks for sorting by priority, most urgent first.
PRIORITY_RANK_SQL = f"CASE t.priority WHEN '{PRIORITY_HIGH}' THEN 0 WHEN '{PRIORITY_MEDIUM}' THEN 1 ELSE 2 END"


def _is_admin(user):
    return user.get("role") == ROLE_ADMIN


def edit_denial(user, task):
    """Why `user` may not edit the task, or None. Automatic tasks follow their source, so nobody edits them."""
    if task["is_auto_generated"]:
        return TASK_AUTO_LOCKED
    if _is_admin(user) or task["created_by"] == user["id"]:
        return None
    return TASK_NOT_CREATOR


def delete_denial(user, task):
    """Admins delete any task; others only tasks they created, which never includes automatic ones."""
    if _is_admin(user) or task["created_by"] == user["id"]:
        return None
    return TASK_NOT_CREATOR


def status_denial(user, task):
    if _is_admin(user) or task["assigned_to"] == user["id"]:
        return None
    return TASK_NOT_ASSIGNEE


def _linked_record(row):
    if row["document_id"]:
        return {"type": LINK_DOCUMENT, "id": row["document_id"], "name": row.get("document_title") or ""}
    if row["maintenance_id"]:
        return {
            "type": LINK_MAINTENANCE,
            "id": row["maintenance_id"],
            "appliance_id": row.get("appliance_id"),
            "name": row.get("appliance_name") or "",
        }
    return None


def serialize_task(row):
    due_date = as_date_text(row["due_date"])
    days_until_due = days_until(due_date)
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row.get("description") or "",
        "status": row["status"],
        "priority": row["priority"],
        "due_date": due_date,
        "days_until_due": days_until_due,
        "is_overdue": row["status"] != TASK_STATUS_COMPLETED and days_until_due is not None and days_until_due < 0,
        "completed_at": to_utc_iso(row.get("completed_at")),
        "completed_by": row.get("completed_by"),
        "completed_by_name": row.get("completed_by_name") or "",
        "assigned_to": row["assigned_to"],
        "assigned_name": row.get("assigned_name") or "",
        "created_by": row.get("created_by"),
        "created_by_name": row.get("created_by_name") or "",
        "is_auto_generated": bool(row["is_auto_generated"]),
        # Where an automatic task came from; None for tasks people added.
        "linked_record": _linked_record(row),
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def tasks_visible_to(user):
    """Admins see the family's tasks; members see the ones they do or added."""
    if _is_admin(user):
        return "", ()
    return " AND (t.assigned_to = %s OR t.created_by = %s)", (user["id"], user["id"])


def task_summary(db, family_id, visibility_sql, visibility_params, today):
    """Counts each task once, so the buckets add up to the total: an open task past its due date
    is Overdue only, not also Pending or In Progress. The status filters still go by stored status."""
    row = db.fetch_one(
        f"""
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN {OVERDUE_SQL} THEN 0 WHEN t.status = %s THEN 1 ELSE 0 END) AS pending,
               SUM(CASE WHEN {OVERDUE_SQL} THEN 0 WHEN t.status = %s THEN 1 ELSE 0 END) AS in_progress,
               SUM(CASE WHEN t.status = %s THEN 1 ELSE 0 END) AS completed,
               SUM(CASE WHEN {OVERDUE_SQL} THEN 1 ELSE 0 END) AS overdue
        FROM tasks t WHERE t.family_id = %s{visibility_sql}
        """,
        (
            today,
            TASK_STATUS_PENDING,
            today,
            TASK_STATUS_IN_PROGRESS,
            TASK_STATUS_COMPLETED,
            today,
            family_id,
            *visibility_params,
        ),
    )
    return {
        "total": int(row["total"] or 0),
        TASK_STATUS_PENDING: int(row["pending"] or 0),
        TASK_STATUS_IN_PROGRESS: int(row["in_progress"] or 0),
        TASK_STATUS_COMPLETED: int(row["completed"] or 0),
        TASK_STATUS_OVERDUE: int(row["overdue"] or 0),
    }


def list_tasks(family_id, user, list_params, *, status=None, priority=None, assigned_to=None, origin=None, task_id=None):
    """Returns (tasks, pagination, summary) for what `user` may see; the summary ignores the filters.

    `task_id` narrows the list to one task, for links from other pages."""
    today = date.today().isoformat()
    visibility_sql, visibility_params = tasks_visible_to(user)
    search_sql, search_params = search_filter(TASK_SEARCH_COLUMNS, list_params.search)
    from_sql = TASK_FROM + " WHERE t.family_id = %s" + visibility_sql + search_sql
    params = (family_id, *visibility_params, *search_params)
    if status == TASK_STATUS_OVERDUE:
        from_sql += f" AND {OVERDUE_SQL}"
        params += (today,)
    elif status == TASK_STATUS_OPEN:
        from_sql += " AND t.status != %s"
        params += (TASK_STATUS_COMPLETED,)
    elif status:
        from_sql += " AND t.status = %s"
        params += (status,)
    if priority:
        from_sql += " AND t.priority = %s"
        params += (priority,)
    if assigned_to:
        from_sql += " AND t.assigned_to = %s"
        params += (assigned_to,)
    if origin:
        from_sql += " AND t.is_auto_generated = %s"
        params += (1 if origin == TASK_ORIGIN_AUTO else 0,)
    if task_id:
        from_sql += " AND t.id = %s"
        params += (task_id,)

    db = get_db()
    try:
        rows, pagination = fetch_page(db, select_sql=TASK_SELECT, from_sql=from_sql, params=params, list_params=list_params)
        summary = task_summary(db, family_id, visibility_sql, visibility_params, today)
        return [serialize_task(row) for row in rows], pagination, summary
    finally:
        db.close()


def _fetch_task(db, family_id, task_id):
    row = db.fetch_one(TASK_SELECT + TASK_FROM + " WHERE t.id = %s AND t.family_id = %s", (task_id, family_id))
    return serialize_task(row) if row else None


def _notify_assignee(db, actor, task):
    """Tell the person a task was just given to, unless they gave it to themselves."""
    if task["assigned_to"] == actor["id"]:
        return
    due = f", due {format_display_date(task['due_date'])}" if task["due_date"] else ""
    create_notification(
        db,
        task["assigned_to"],
        NOTIFICATION_TYPE_TASK,
        f"New task: {task['title']}",
        f"{actor['full_name']} assigned this task to you{due}.",
        reference_id=task["id"],
    )


def _assignee_for(db, family_id, user, requested, current):
    """Who the task goes to. Admins choose anyone in the family who has set up their account; members keep it with
    themselves, or with whoever an admin gave it to. Returns (outcome, assignee_id)."""
    if _is_admin(user):
        if not requested:
            raise ValidationError("Choose who the task is for.")
        check_assignable_member(db, family_id, requested, current, "Choose someone from your family.")
        return None, requested
    allowed = current if current is not None else user["id"]
    if requested not in (None, allowed):
        return TASK_ASSIGNEE_LOCKED, None
    return None, allowed


def create_task(family_id, user, details):
    """`details` holds TASK_COLUMNS; new tasks start Pending. Returns (outcome, task)."""
    db = get_db()
    try:
        with db.transaction():
            outcome, assignee_id = _assignee_for(db, family_id, user, details["assigned_to"], None)
            if outcome:
                return outcome, None
            values = {**details, "assigned_to": assignee_id}
            task_id = db.execute(
                f"INSERT INTO tasks ({', '.join(TASK_COLUMNS)}, status, family_id, created_by) "
                f"VALUES ({', '.join(['%s'] * len(TASK_COLUMNS))}, %s, %s, %s)",
                (*(values[column] for column in TASK_COLUMNS), TASK_STATUS_PENDING, family_id, user["id"]),
            )
            task = _fetch_task(db, family_id, task_id)
            _notify_assignee(db, user, task)
            return None, task
    finally:
        db.close()


def update_task(family_id, task_id, user, details):
    """Full replace of TASK_COLUMNS; the status changes only through change_task_status."""
    db = get_db()
    try:
        with db.transaction():
            task = _fetch_task(db, family_id, task_id)
            if not task:
                return TASK_NOT_FOUND, None
            denial = edit_denial(user, task)
            if denial:
                return denial, None
            outcome, assignee_id = _assignee_for(db, family_id, user, details["assigned_to"], task["assigned_to"])
            if outcome:
                return outcome, None
            values = {**details, "assigned_to": assignee_id}
            assignments = ", ".join(f"{column} = %s" for column in TASK_COLUMNS)
            db.execute(
                f"UPDATE tasks SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND family_id = %s",
                (*(values[column] for column in TASK_COLUMNS), task_id, family_id),
            )
            updated = _fetch_task(db, family_id, task_id)
            if updated["assigned_to"] != task["assigned_to"]:
                _notify_assignee(db, user, updated)
            return None, updated
    finally:
        db.close()


def change_task_status(family_id, task_id, user, status):
    """Sets the status, stamping completed_at and completed_by on completion and clearing them when work resumes."""
    if status not in TASK_STATUSES:
        raise ValueError(f"Unknown task status: {status}")
    db = get_db()
    try:
        with db.transaction():
            task = _fetch_task(db, family_id, task_id)
            if not task:
                return TASK_NOT_FOUND, None
            denial = status_denial(user, task)
            if denial:
                return denial, None
            if task["status"] == status:
                return None, task
            is_completing = status == TASK_STATUS_COMPLETED
            completed_at_sql = "CURRENT_TIMESTAMP" if is_completing else "NULL"
            db.execute(
                f"UPDATE tasks SET status = %s, completed_at = {completed_at_sql}, completed_by = %s, "
                "updated_at = CURRENT_TIMESTAMP WHERE id = %s AND family_id = %s",
                (status, user["id"] if is_completing else None, task_id, family_id),
            )
            return None, _fetch_task(db, family_id, task_id)
    finally:
        db.close()


def delete_task(family_id, task_id, user):
    """Returns the outcome: None once deleted. A deleted maintenance task returns if its visit is saved again."""
    db = get_db()
    try:
        with db.transaction():
            task = _fetch_task(db, family_id, task_id)
            if not task:
                return TASK_NOT_FOUND
            denial = delete_denial(user, task)
            if denial:
                return denial
            db.execute("DELETE FROM tasks WHERE id = %s AND family_id = %s", (task_id, family_id))
        return None
    finally:
        db.close()
