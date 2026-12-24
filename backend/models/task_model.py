from config.db import get_db


def list_tasks(family_id, status_filter=None):
    db = get_db()
    try:
        if status_filter and status_filter != "All":
            return db.fetch_all(
                "SELECT * FROM tasks WHERE family_id = %s AND status = %s ORDER BY id DESC",
                (family_id, status_filter),
            )
        return db.fetch_all(
            "SELECT * FROM tasks WHERE family_id = %s ORDER BY id DESC",
            (family_id,),
        )
    finally:
        db.close()


def create_task(family_id, created_by, data, maintenance_id=None, db=None):
    owns_db = db is None
    if owns_db:
        db = get_db()
    try:
        if maintenance_id is not None:
            linked_maintenance = db.fetch_one(
                """
                SELECT mr.id
                FROM maintenance_records mr
                JOIN appliances a ON a.id = mr.appliance_id
                WHERE mr.id = %s AND a.family_id = %s
                """,
                (maintenance_id, family_id),
            )
            if not linked_maintenance:
                raise ValueError("Maintenance record does not belong to this family.")

        assigned_to = data.get("assigned_to") or None
        assigned_name = (data.get("assigned_name") or "").strip()

        if assigned_to and not assigned_name:
            member = db.fetch_one(
                "SELECT full_name FROM users WHERE id = %s AND family_id = %s",
                (assigned_to, family_id),
            )
            if member:
                assigned_name = member["full_name"]

        task_id = db.execute(
            """
            INSERT INTO tasks (
                family_id, title, description, assigned_to, assigned_name,
                created_by, status, priority, category, due_date, maintenance_id
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                family_id,
                data["title"].strip(),
                (data.get("description") or "").strip(),
                assigned_to,
                assigned_name,
                created_by,
                data.get("status", "Pending"),
                data.get("priority", "Medium"),
                data.get("category", "Household").strip() or "Household",
                data.get("due_date") or None,
                maintenance_id,
            ),
        )
        return db.fetch_one("SELECT * FROM tasks WHERE id = %s", (task_id,))
    finally:
        if owns_db:
            db.close()


def update_task(family_id, task_id, data, db=None):
    owns_db = db is None
    if owns_db:
        db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s AND family_id = %s",
            (task_id, family_id),
        )
        if not existing:
            return None

        assigned_to = data.get("assigned_to", existing.get("assigned_to"))
        assigned_name = data.get("assigned_name", existing.get("assigned_name") or "")

        if "assigned_to" in data and assigned_to:
            member = db.fetch_one(
                "SELECT full_name FROM users WHERE id = %s AND family_id = %s",
                (assigned_to, family_id),
            )
            if member:
                assigned_name = member["full_name"]
        elif "assigned_to" in data and not assigned_to:
            assigned_name = ""

        db.execute(
            """
            UPDATE tasks
            SET title = %s,
                description = %s,
                assigned_to = %s,
                assigned_name = %s,
                status = %s,
                priority = %s,
                category = %s,
                due_date = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """,
            (
                data.get("title", existing["title"]).strip(),
                data.get("description", existing.get("description") or "").strip(),
                assigned_to or None,
                assigned_name.strip(),
                data.get("status", existing["status"]),
                data.get("priority", existing["priority"]),
                data.get("category", existing.get("category") or "Household").strip(),
                data.get("due_date", existing.get("due_date")) or None,
                task_id,
                family_id,
            ),
        )
        return db.fetch_one("SELECT * FROM tasks WHERE id = %s", (task_id,))
    finally:
        if owns_db:
            db.close()


def delete_task(family_id, task_id):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT id FROM tasks WHERE id = %s AND family_id = %s",
            (task_id, family_id),
        )
        if not existing:
            return False
        db.execute("DELETE FROM tasks WHERE id = %s AND family_id = %s", (task_id, family_id))
        return True
    finally:
        db.close()
