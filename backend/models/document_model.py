from config.constants import (
    EXPIRY_STATUS_EXPIRED,
    EXPIRY_STATUS_EXPIRING_SOON,
    EXPIRY_STATUS_VALID,
    PRIORITY_HIGH,
    PRIORITY_MEDIUM,
    ROLE_ADMIN,
    TASK_STATUS_COMPLETED,
)
from config.db import get_db
from config.expiry import (
    as_date_text,
    days_until,
    expiry_counts,
    expiry_filter,
    expiry_status,
    expiry_window,
    format_display_date,
)
from config.pagination import fetch_page, search_filter
from config.timestamps import to_utc_iso
from models.auto_task_model import auto_task_assignee, save_auto_task
from models.family_model import check_assignable_member

DOCUMENT_SEARCH_COLUMNS = ("d.title", "d.notes")
DOCUMENT_SELECT = """
    SELECT d.id, d.title, d.category, d.owner_id, owner.full_name AS owner_name,
           d.issue_date, d.expiry_date, d.cloud_link, d.notes, d.created_by,
           d.created_at, d.updated_at
"""
DOCUMENT_FROM = " FROM documents d LEFT JOIN users owner ON owner.id = d.owner_id"
DOCUMENT_COLUMNS = ("title", "category", "owner_id", "issue_date", "expiry_date", "cloud_link", "notes")

OPEN_RENEWAL_TASK_SQL = (
    "SELECT id FROM tasks WHERE document_id = %s AND is_auto_generated = 1 AND status != %s"
)


def can_manage_document(user, document):
    """Admins manage every document; members manage the ones they added or own (plan decision 1.2)."""
    return user.get("role") == ROLE_ADMIN or user["id"] in (document["created_by"], document["owner_id"])


def serialize_document(row):
    expiry_date = as_date_text(row["expiry_date"])
    return {
        "id": row["id"],
        "title": row["title"],
        "category": row["category"],
        "owner_id": row["owner_id"],
        "owner_name": row.get("owner_name") or "",
        "issue_date": as_date_text(row["issue_date"]),
        "expiry_date": expiry_date,
        # Documents without an expiry date never lapse.
        "expiry_status": expiry_status(expiry_date, undated_status=EXPIRY_STATUS_VALID),
        "days_until_expiry": days_until(expiry_date),
        "cloud_link": row.get("cloud_link") or "",
        "notes": row.get("notes") or "",
        "created_by": row["created_by"],
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def document_summary(db, family_id, window):
    counts_sql, counts_params = expiry_counts("expiry_date", "expiry", window)
    row = db.fetch_one(
        f"SELECT COUNT(*) AS total, {counts_sql} FROM documents WHERE family_id = %s",
        (*counts_params, family_id),
    )
    total, expired, expiring_soon = (int(row[key] or 0) for key in ("total", "expiry_expired", "expiry_expiring_soon"))
    return {
        "total": total,
        EXPIRY_STATUS_VALID: total - expired - expiring_soon,
        EXPIRY_STATUS_EXPIRING_SOON: expiring_soon,
        EXPIRY_STATUS_EXPIRED: expired,
    }


def list_documents(family_id, list_params, *, category=None, status=None, owner_id=None, document_id=None):
    """Returns (documents, pagination, summary); the summary counts the whole family, ignoring filters.

    `document_id` narrows the list to one document, for links from other pages."""
    window = expiry_window()
    search_sql, params = search_filter(DOCUMENT_SEARCH_COLUMNS, list_params.search)
    from_sql = DOCUMENT_FROM + " WHERE d.family_id = %s" + search_sql
    params = (family_id, *params)
    if category:
        from_sql += " AND d.category = %s"
        params += (category,)
    if owner_id:
        from_sql += " AND d.owner_id = %s"
        params += (owner_id,)
    if document_id:
        from_sql += " AND d.id = %s"
        params += (document_id,)
    if status:
        status_sql, status_params = expiry_filter("d.expiry_date", status, window, undated_status=EXPIRY_STATUS_VALID)
        from_sql += status_sql
        params += status_params

    db = get_db()
    try:
        rows, pagination = fetch_page(
            db, select_sql=DOCUMENT_SELECT, from_sql=from_sql, params=params, list_params=list_params
        )
        return [serialize_document(row) for row in rows], pagination, document_summary(db, family_id, window)
    finally:
        db.close()


def _fetch_document(db, family_id, document_id):
    return db.fetch_one(DOCUMENT_SELECT + DOCUMENT_FROM + " WHERE d.id = %s AND d.family_id = %s", (document_id, family_id))


def get_document(family_id, document_id):
    db = get_db()
    try:
        row = _fetch_document(db, family_id, document_id)
        return serialize_document(row) if row else None
    finally:
        db.close()


def _check_owner(db, family_id, owner_id, current_owner_id=None):
    # No owner means the whole family's document.
    if owner_id:
        check_assignable_member(db, family_id, owner_id, current_owner_id, "Choose a document owner from your family.")


def _sync_renewal_task(db, family_id, document):
    """Keep at most one open renewal task per document, matching its current expiry date.

    Linked by document_id (not by title, so renaming a document keeps its task). A renewal
    already completed for this expiry date is not recreated; a new expiry date starts a new one.
    """
    open_task = db.fetch_one(OPEN_RENEWAL_TASK_SQL, (document["id"], TASK_STATUS_COMPLETED))
    if document["expiry_status"] == EXPIRY_STATUS_VALID:
        # Renewed, expiry pushed out or removed: the reminder no longer applies.
        if open_task:
            db.execute("DELETE FROM tasks WHERE id = %s", (open_task["id"],))
        return

    # The owner renews their own document; shared ones go to an admin.
    assignee = auto_task_assignee(db, family_id, document["owner_id"])
    details = {
        "title": f"Renew {document['title']}",
        "description": f"{document['category']} document expires on {format_display_date(document['expiry_date'])}. "
        "Renew it, then update the expiry date in Documents.",
        "assigned_to": assignee["id"],
        "priority": PRIORITY_HIGH if document["expiry_status"] == EXPIRY_STATUS_EXPIRED else PRIORITY_MEDIUM,
        "due_date": document["expiry_date"],
    }
    if not open_task:
        already_renewed = db.fetch_one(
            "SELECT id FROM tasks WHERE document_id = %s AND is_auto_generated = 1 AND due_date = %s",
            (document["id"], document["expiry_date"]),
        )
        if already_renewed:
            return
    save_auto_task(
        db,
        family_id,
        open_task["id"] if open_task else None,
        details,
        source_column="document_id",
        source_id=document["id"],
    )


def refresh_renewal_tasks(db):
    """Bring renewal tasks up to date with the passing days; returns how many documents were synced.

    Saving a document syncs its task, but time moves on after that: a document saved before it came
    within EXPIRY_WARNING_DAYS has no task yet, and one that has since expired still has a Medium one.
    """
    window = expiry_window()
    renewal_task = "SELECT 1 FROM tasks t WHERE t.document_id = d.id AND t.is_auto_generated = 1"
    rows = db.fetch_all(
        DOCUMENT_SELECT + ", d.family_id" + DOCUMENT_FROM
        + " WHERE d.expiry_date IS NOT NULL AND d.expiry_date <= %s AND ("
        f"NOT EXISTS ({renewal_task} AND t.due_date = d.expiry_date)"
        f" OR (d.expiry_date < %s AND EXISTS ({renewal_task} AND t.status != %s AND t.priority != %s)))",
        (window["warn_until"], window["today"], TASK_STATUS_COMPLETED, PRIORITY_HIGH),
    )
    for row in rows:
        _sync_renewal_task(db, row["family_id"], serialize_document(row))
    return len(rows)


def create_document(family_id, actor_id, details):
    db = get_db()
    try:
        with db.transaction():
            _check_owner(db, family_id, details["owner_id"])
            document_id = db.execute(
                f"INSERT INTO documents ({', '.join(DOCUMENT_COLUMNS)}, family_id, created_by) "
                f"VALUES ({', '.join(['%s'] * len(DOCUMENT_COLUMNS))}, %s, %s)",
                (*(details[column] for column in DOCUMENT_COLUMNS), family_id, actor_id),
            )
            document = serialize_document(_fetch_document(db, family_id, document_id))
            _sync_renewal_task(db, family_id, document)
        return document
    finally:
        db.close()


def update_document(family_id, document_id, details):
    """Returns the updated document, or None when it is not in the family."""
    db = get_db()
    try:
        with db.transaction():
            existing = _fetch_document(db, family_id, document_id)
            if not existing:
                return None
            _check_owner(db, family_id, details["owner_id"], existing["owner_id"])
            assignments = ", ".join(f"{column} = %s" for column in DOCUMENT_COLUMNS)
            db.execute(
                f"UPDATE documents SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND family_id = %s",
                (*(details[column] for column in DOCUMENT_COLUMNS), document_id, family_id),
            )
            document = serialize_document(_fetch_document(db, family_id, document_id))
            _sync_renewal_task(db, family_id, document)
        return document
    finally:
        db.close()


def delete_document(family_id, document_id):
    """Deletes the document and its open renewal task; completed renewals stay as history."""
    db = get_db()
    try:
        with db.transaction():
            if not _fetch_document(db, family_id, document_id):
                return False
            db.execute(
                "DELETE FROM tasks WHERE document_id = %s AND is_auto_generated = 1 AND status != %s",
                (document_id, TASK_STATUS_COMPLETED),
            )
            db.execute("UPDATE tasks SET document_id = NULL WHERE document_id = %s", (document_id,))
            db.execute("DELETE FROM documents WHERE id = %s AND family_id = %s", (document_id, family_id))
        return True
    finally:
        db.close()
