from datetime import date, datetime
from config.db import get_db
from models.task_model import create_task

REMINDER_THRESHOLD_DAYS = 30
VALID_CATEGORIES = (
    "Passport",
    "Insurance",
    "ID Card",
    "Property",
    "Medical",
    "Vehicle",
    "Financial",
    "Other",
)


def compute_document_status(expiry_date_str):
    """Return ('Active' | 'Expiring Soon' | 'Expired') using a 30-day threshold."""
    if not expiry_date_str:
        return "Active"
    try:
        expiry = datetime.strptime(str(expiry_date_str)[:10], "%Y-%m-%d").date()
    except ValueError:
        return "Active"

    days_left = (expiry - date.today()).days
    if days_left < 0:
        return "Expired"
    if days_left <= REMINDER_THRESHOLD_DAYS:
        return "Expiring Soon"
    return "Active"


def _attach_status(doc):
    if not doc:
        return None
    doc["status"] = compute_document_status(doc.get("expiry_date"))
    return doc


def _resolve_family_owner(db, family_id, owner_id):
    """Verify owner_id belongs to family_id and return (owner_id, owner_name)."""
    if not owner_id:
        return None, ""
    member = db.fetch_one(
        "SELECT id, full_name FROM users WHERE id = %s AND family_id = %s",
        (owner_id, family_id),
    )
    if not member:
        raise ValueError("Selected document owner does not belong to your family.")
    return member["id"], member["full_name"]


def _ensure_renewal_task(db, family_id, created_by, doc):
    """Create a renewal task if doc is Expiring Soon or Expired and no open task exists."""
    status = doc.get("status")
    if status not in ("Expiring Soon", "Expired") or not doc.get("expiry_date"):
        return

    task_title = f"Renew {doc['title']}"
    existing = db.fetch_one(
        """
        SELECT id FROM tasks
        WHERE family_id = %s AND title = %s AND category = 'Document Renewal' AND status != 'Completed'
        """,
        (family_id, task_title),
    )
    if existing:
        return

    create_task(
        family_id,
        created_by,
        {
            "title": task_title,
            "description": f"Automatic renewal reminder for {doc['category']} document (expires {doc['expiry_date']}).",
            "assigned_to": doc.get("owner_id") or created_by,
            "priority": "High" if status == "Expired" else "Medium",
            "category": "Document Renewal",
            "due_date": doc.get("expiry_date"),
        },
    )


def list_documents(family_id, category_filter=None, status_filter=None):
    db = get_db()
    try:
        sql = "SELECT * FROM documents WHERE family_id = %s"
        params = [family_id]

        if category_filter and category_filter != "All":
            sql += " AND category = %s"
            params.append(category_filter)

        sql += " ORDER BY CASE WHEN expiry_date IS NULL OR expiry_date = '' THEN 1 ELSE 0 END, expiry_date ASC, created_at DESC"
        rows = db.fetch_all(sql, tuple(params))
        docs = [_attach_status(row) for row in rows]

        if status_filter and status_filter != "All":
            docs = [d for d in docs if d["status"] == status_filter]
        return docs
    finally:
        db.close()


def get_document_by_id(family_id, doc_id):
    db = get_db()
    try:
        row = db.fetch_one(
            "SELECT * FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        return _attach_status(row)
    finally:
        db.close()


def create_document(family_id, created_by, data):
    db = get_db()
    try:
        owner_id, owner_name = _resolve_family_owner(
            db, family_id, data.get("owner_id")
        )
        category = (data.get("category") or "Other").strip() or "Other"
        expiry_date = (data.get("expiry_date") or "").strip() or None

        doc_id = db.execute(
            """
            INSERT INTO documents (
                family_id, title, category, owner_id, owner_name,
                expiry_date, cloud_link, notes, created_by
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                family_id,
                data["title"].strip(),
                category,
                owner_id,
                owner_name,
                expiry_date,
                (data.get("cloud_link") or "").strip(),
                (data.get("notes") or "").strip(),
                created_by,
            ),
        )
        row = db.fetch_one(
            "SELECT * FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        doc = _attach_status(row)
        _ensure_renewal_task(db, family_id, created_by, doc)
        return doc
    finally:
        db.close()


def update_document(family_id, doc_id, updated_by, data):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        if not existing:
            return None

        if "owner_id" in data:
            owner_id, owner_name = _resolve_family_owner(
                db, family_id, data.get("owner_id")
            )
        else:
            owner_id = existing["owner_id"]
            owner_name = existing["owner_name"]

        title = (data.get("title") if "title" in data else existing["title"]).strip()
        category = (
            data.get("category") if "category" in data else existing["category"]
        ).strip() or "Other"
        expiry_date = (
            (data.get("expiry_date") or "").strip() or None
            if "expiry_date" in data
            else existing["expiry_date"]
        )
        cloud_link = (
            (data.get("cloud_link") or "").strip()
            if "cloud_link" in data
            else existing["cloud_link"]
        )
        notes = (
            (data.get("notes") or "").strip()
            if "notes" in data
            else existing["notes"]
        )

        db.execute(
            """
            UPDATE documents
            SET title = %s, category = %s, owner_id = %s, owner_name = %s,
                expiry_date = %s, cloud_link = %s, notes = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """,
            (
                title,
                category,
                owner_id,
                owner_name,
                expiry_date,
                cloud_link,
                notes,
                doc_id,
                family_id,
            ),
        )
        row = db.fetch_one(
            "SELECT * FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        doc = _attach_status(row)
        _ensure_renewal_task(db, family_id, updated_by, doc)
        return doc
    finally:
        db.close()


def delete_document(family_id, doc_id):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT id FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        if not existing:
            return False
        db.execute(
            "DELETE FROM documents WHERE id = %s AND family_id = %s",
            (doc_id, family_id),
        )
        return True
    finally:
        db.close()
