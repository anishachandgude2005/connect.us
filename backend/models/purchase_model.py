from config.constants import (
    NOTIFICATION_TYPE_PURCHASE,
    PURCHASE_STATUS_APPROVED,
    PURCHASE_STATUS_BOUGHT,
    PURCHASE_STATUS_PENDING,
    PURCHASE_STATUS_REJECTED,
    PURCHASE_STATUSES,
    ROLE_ADMIN,
)
from config.db import get_db
from config.pagination import fetch_page, search_filter
from config.timestamps import to_utc_iso
from models.notification_model import create_notification

# Outcomes returned with (outcome, purchase); routes map each one to an error response.
PURCHASE_NOT_FOUND = "not_found"
PURCHASE_NOT_REQUESTER = "not_requester"
PURCHASE_ALREADY_REVIEWED = "already_reviewed"
PURCHASE_STATUS_CONFLICT = "status_conflict"

# The status a request must be in before it can move to each status (ERD: pending, approved, bought).
STATUS_TRANSITIONS = {
    PURCHASE_STATUS_APPROVED: PURCHASE_STATUS_PENDING,
    PURCHASE_STATUS_REJECTED: PURCHASE_STATUS_PENDING,
    PURCHASE_STATUS_BOUGHT: PURCHASE_STATUS_APPROVED,
}

PURCHASE_SEARCH_COLUMNS = ("p.item_name", "p.notes")
PURCHASE_SELECT = """
    SELECT p.id, p.item_name, p.product_url, p.estimated_price, p.priority, p.notes, p.status,
           p.requested_by, requester.full_name AS requested_by_name,
           p.handled_by, handler.full_name AS handled_by_name, p.handled_at,
           p.created_at, p.updated_at
"""
PURCHASE_FROM = """
    FROM purchase_requests p
    LEFT JOIN users requester ON requester.id = p.requested_by
    LEFT JOIN users handler ON handler.id = p.handled_by
"""
PURCHASE_COLUMNS = ("item_name", "product_url", "estimated_price", "priority", "notes")


def manage_denial(user, purchase):
    """Why `user` may not edit or delete the request, or None when they may.

    Admins manage every request. A member manages their own until an admin acts on it,
    so a decision is never made on details that change afterwards.
    """
    if user.get("role") == ROLE_ADMIN:
        return None
    if purchase["requested_by"] != user["id"]:
        return PURCHASE_NOT_REQUESTER
    if purchase["status"] != PURCHASE_STATUS_PENDING:
        return PURCHASE_ALREADY_REVIEWED
    return None


def serialize_purchase(row):
    price = row.get("estimated_price")
    return {
        "id": row["id"],
        "item_name": row["item_name"],
        "product_url": row.get("product_url") or "",
        "estimated_price": float(price) if price is not None else None,
        "priority": row["priority"],
        "notes": row.get("notes") or "",
        "status": row["status"],
        "requested_by": row["requested_by"],
        "requested_by_name": row.get("requested_by_name") or "",
        "handled_by": row.get("handled_by"),
        "handled_by_name": row.get("handled_by_name") or "",
        "handled_at": to_utc_iso(row.get("handled_at")),
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def purchase_summary(db, family_id):
    rows = db.fetch_all(
        "SELECT status, COUNT(*) AS total FROM purchase_requests WHERE family_id = %s GROUP BY status",
        (family_id,),
    )
    counts = {row["status"]: int(row["total"]) for row in rows}
    return {
        "total": sum(counts.values()),
        **{status: counts.get(status, 0) for status in PURCHASE_STATUSES},
    }


def list_purchase_requests(family_id, list_params, *, status=None, priority=None, purchase_id=None):
    """Returns (purchases, pagination, summary); the summary counts the whole family, ignoring filters."""
    search_sql, params = search_filter(PURCHASE_SEARCH_COLUMNS, list_params.search)
    from_sql = PURCHASE_FROM + " WHERE p.family_id = %s" + search_sql
    params = (family_id, *params)
    if status:
        from_sql += " AND p.status = %s"
        params += (status,)
    if priority:
        from_sql += " AND p.priority = %s"
        params += (priority,)
    if purchase_id:
        from_sql += " AND p.id = %s"
        params += (purchase_id,)

    db = get_db()
    try:
        rows, pagination = fetch_page(
            db, select_sql=PURCHASE_SELECT, from_sql=from_sql, params=params, list_params=list_params
        )
        return [serialize_purchase(row) for row in rows], pagination, purchase_summary(db, family_id)
    finally:
        db.close()


def _fetch_purchase(db, family_id, purchase_id):
    return db.fetch_one(
        PURCHASE_SELECT + PURCHASE_FROM + " WHERE p.id = %s AND p.family_id = %s",
        (purchase_id, family_id),
    )


def create_purchase_request(family_id, actor_id, details):
    db = get_db()
    try:
        with db.transaction():
            purchase_id = db.execute(
                f"INSERT INTO purchase_requests ({', '.join(PURCHASE_COLUMNS)}, status, family_id, requested_by) "
                f"VALUES ({', '.join(['%s'] * len(PURCHASE_COLUMNS))}, %s, %s, %s)",
                (*(details[column] for column in PURCHASE_COLUMNS), PURCHASE_STATUS_PENDING, family_id, actor_id),
            )
            row = _fetch_purchase(db, family_id, purchase_id)
        return serialize_purchase(row)
    finally:
        db.close()


def update_purchase_request(family_id, purchase_id, user, details):
    """Replaces the request's details; returns (outcome, purchase), with outcome None on success."""
    db = get_db()
    try:
        with db.transaction():
            row = _fetch_purchase(db, family_id, purchase_id)
            if not row:
                return PURCHASE_NOT_FOUND, None
            denial = manage_denial(user, row)
            if denial:
                return denial, None
            assignments = ", ".join(f"{column} = %s" for column in PURCHASE_COLUMNS)
            db.execute(
                f"UPDATE purchase_requests SET {assignments}, updated_at = CURRENT_TIMESTAMP "
                "WHERE id = %s AND family_id = %s",
                (*(details[column] for column in PURCHASE_COLUMNS), purchase_id, family_id),
            )
            row = _fetch_purchase(db, family_id, purchase_id)
        return None, serialize_purchase(row)
    finally:
        db.close()


def change_purchase_status(family_id, purchase_id, actor_id, status):
    """Moves the request along STATUS_TRANSITIONS and records who did it and when.

    Returns (outcome, purchase); on PURCHASE_STATUS_CONFLICT the purchase is the unchanged request.
    """
    db = get_db()
    try:
        with db.transaction():
            row = _fetch_purchase(db, family_id, purchase_id)
            if not row:
                return PURCHASE_NOT_FOUND, None
            if row["status"] != STATUS_TRANSITIONS[status]:
                return PURCHASE_STATUS_CONFLICT, serialize_purchase(row)
            db.execute(
                """
                UPDATE purchase_requests
                SET status = %s, handled_by = %s, handled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
                WHERE id = %s AND family_id = %s
                """,
                (status, actor_id, purchase_id, family_id),
            )
            row = _fetch_purchase(db, family_id, purchase_id)
            # An admin handling their own request needs no notice.
            if row["requested_by"] != actor_id:
                create_notification(
                    db,
                    row["requested_by"],
                    NOTIFICATION_TYPE_PURCHASE,
                    f"Purchase {status.lower()}: {row['item_name']}",
                    f"{row['handled_by_name']} marked your request as {status}.",
                    reference_id=purchase_id,
                )
        return None, serialize_purchase(row)
    finally:
        db.close()


def delete_purchase_request(family_id, purchase_id, user):
    """Returns the outcome: None once deleted."""
    db = get_db()
    try:
        with db.transaction():
            row = _fetch_purchase(db, family_id, purchase_id)
            if not row:
                return PURCHASE_NOT_FOUND
            denial = manage_denial(user, row)
            if denial:
                return denial
            db.execute("DELETE FROM purchase_requests WHERE id = %s AND family_id = %s", (purchase_id, family_id))
        return None
    finally:
        db.close()
