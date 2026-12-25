from config.db import get_db

VALID_STATUSES = {"Requested", "Approved", "Rejected", "Ordered", "Delivered"}
REQUESTER_EDITABLE_STATUS = "Requested"


def _requester_scope(requester_id):
    """SQL filter for a non-admin: only their own request, and only before an admin has acted on it."""
    if requester_id is None:
        return "", ()
    return (
        " AND requested_by = %s AND status = %s",
        (requester_id, REQUESTER_EDITABLE_STATUS),
    )


def list_purchase_requests(family_id, status_filter=None):
    db = get_db()
    try:
        if status_filter and status_filter != "All":
            return db.fetch_all(
                "SELECT * FROM purchase_requests WHERE family_id = %s AND status = %s ORDER BY id DESC",
                (family_id, status_filter),
            )
        return db.fetch_all(
            "SELECT * FROM purchase_requests WHERE family_id = %s ORDER BY id DESC",
            (family_id,),
        )
    finally:
        db.close()


def create_purchase_request(family_id, user, data):
    db = get_db()
    try:
        price = data.get("estimated_price")
        price_val = float(price) if price not in (None, "") else None
        qty = int(data.get("quantity") or 1)

        item_id = db.execute(
            """
            INSERT INTO purchase_requests (
                family_id, item_name, product_url, estimated_price, quantity,
                priority, notes, status, requested_by, requested_by_name
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'Requested', %s, %s)
            """,
            (
                family_id,
                data["item_name"].strip(),
                (data.get("product_url") or "").strip(),
                price_val,
                max(1, qty),
                data.get("priority", "Medium"),
                (data.get("notes") or "").strip(),
                user["id"],
                user["full_name"],
            ),
        )
        return db.fetch_one("SELECT * FROM purchase_requests WHERE id = %s", (item_id,))
    finally:
        db.close()


def update_purchase_status(family_id, item_id, reviewer_name, data):
    new_status = data.get("status")
    if new_status not in VALID_STATUSES:
        return None, "Invalid purchase status."

    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM purchase_requests WHERE id = %s AND family_id = %s",
            (item_id, family_id),
        )
        if not existing:
            return None, "Purchase request not found."

        db.execute(
            """
            UPDATE purchase_requests
            SET status = %s,
                reviewed_by_name = %s,
                rejection_reason = %s,
                tracking_note = %s,
                expected_delivery = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """,
            (
                new_status,
                reviewer_name,
                data.get("rejection_reason", existing.get("rejection_reason") or "").strip(),
                data.get("tracking_note", existing.get("tracking_note") or "").strip(),
                data.get("expected_delivery", existing.get("expected_delivery")) or None,
                item_id,
                family_id,
            ),
        )
        return db.fetch_one("SELECT * FROM purchase_requests WHERE id = %s", (item_id,)), ""
    finally:
        db.close()


def update_purchase_request(family_id, item_id, data, requester_id=None):
    db = get_db()
    try:
        requester_filter, requester_params = _requester_scope(requester_id)
        existing = db.fetch_one(
            "SELECT * FROM purchase_requests WHERE id = %s AND family_id = %s"
            + requester_filter,
            (item_id, family_id) + requester_params,
        )
        if not existing:
            return None

        price = data.get("estimated_price", existing.get("estimated_price"))
        price_val = float(price) if price not in (None, "") else None
        qty = int(data.get("quantity", existing.get("quantity") or 1))

        db.execute(
            """
            UPDATE purchase_requests
            SET item_name = %s,
                product_url = %s,
                estimated_price = %s,
                quantity = %s,
                priority = %s,
                notes = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """
            + requester_filter,
            (
                data.get("item_name", existing["item_name"]).strip(),
                data.get("product_url", existing.get("product_url") or "").strip(),
                price_val,
                max(1, qty),
                data.get("priority", existing["priority"]),
                data.get("notes", existing.get("notes") or "").strip(),
                item_id,
                family_id,
            )
            + requester_params,
        )
        return db.fetch_one("SELECT * FROM purchase_requests WHERE id = %s", (item_id,))
    finally:
        db.close()


def delete_purchase_request(family_id, item_id, requester_id=None):
    db = get_db()
    try:
        requester_filter, requester_params = _requester_scope(requester_id)
        existing = db.fetch_one(
            "SELECT id FROM purchase_requests WHERE id = %s AND family_id = %s"
            + requester_filter,
            (item_id, family_id) + requester_params,
        )
        if not existing:
            return False
        db.execute(
            "DELETE FROM purchase_requests WHERE id = %s AND family_id = %s"
            + requester_filter,
            (item_id, family_id) + requester_params,
        )
        return True
    finally:
        db.close()
