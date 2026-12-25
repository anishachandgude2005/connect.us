from config.db import get_db


def list_tasks(family_id, status_filter=None, user_id=None, is_admin=False):
    db = get_db()
    try:
        conditions = ["family_id = %s"]
        params = [family_id]
        if not is_admin and user_id is not None:
            conditions.append("(assigned_to IS NULL OR assigned_to = %s)")
            params.append(user_id)
        if status_filter and status_filter != "All":
            conditions.append("status = %s")
            params.append(status_filter)
        return db.fetch_all(
            f"SELECT * FROM tasks WHERE {' AND '.join(conditions)} ORDER BY id DESC",
            tuple(params),
        )
    finally:
        db.close()


def get_task_by_id(family_id, task_id):
    db = get_db()
    try:
        return db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s AND family_id = %s",
            (task_id, family_id),
        )
    finally:
        db.close()


def _resolve_assignee(db, family_id, assigned_to):
    if assigned_to in (None, ""):
        return None, ""
    if isinstance(assigned_to, bool):
        raise ValueError("Assigned user must be a family member.")
    if isinstance(assigned_to, float) and not assigned_to.is_integer():
        raise ValueError("Assigned user must be a family member.")
    try:
        assigned_to = int(assigned_to)
    except (OverflowError, TypeError, ValueError):
        raise ValueError("Assigned user must be a family member.")

    member = db.fetch_one(
        "SELECT id, full_name FROM users WHERE id = %s AND family_id = %s",
        (assigned_to, family_id),
    )
    if not member:
        raise ValueError("Assigned user must belong to this family.")
    return member["id"], member["full_name"]


def _task_actor_filter(requester_id, assigned_status_only):
    if requester_id is None:
        return "", ()
    if assigned_status_only:
        return " AND assigned_to = %s", (requester_id,)
    return " AND created_by = %s AND assigned_to = %s", (
        requester_id,
        requester_id,
    )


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

        assigned_to, assigned_name = _resolve_assignee(
            db, family_id, data.get("assigned_to")
        )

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
        return db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s AND family_id = %s",
            (task_id, family_id),
        )
    finally:
        if owns_db:
            db.close()


def update_task(
    family_id,
    task_id,
    data,
    db=None,
    requester_id=None,
    assigned_status_only=False,
):
    owns_db = db is None
    if owns_db:
        db = get_db()
    try:
        actor_filter, actor_params = _task_actor_filter(
            requester_id, assigned_status_only
        )
        existing = db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s AND family_id = %s" + actor_filter,
            (task_id, family_id) + actor_params,
        )
        if not existing:
            return None

        if "assigned_to" in data:
            assigned_to, assigned_name = _resolve_assignee(
                db, family_id, data["assigned_to"]
            )
        else:
            assigned_to = existing.get("assigned_to")
            assigned_name = existing.get("assigned_name") or ""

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
            """
            + actor_filter,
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
            )
            + actor_params,
        )
        return db.fetch_one(
            "SELECT * FROM tasks WHERE id = %s AND family_id = %s",
            (task_id, family_id),
        )
    finally:
        if owns_db:
            db.close()


def delete_task(family_id, task_id, requester_id=None):
    db = get_db()
    try:
        with db.transaction():
            actor_filter, actor_params = _task_actor_filter(
                requester_id, assigned_status_only=False
            )
            existing = db.fetch_one(
                "SELECT id, maintenance_id FROM tasks WHERE id = %s AND family_id = %s"
                + actor_filter,
                (task_id, family_id) + actor_params,
            )
            if not existing:
                return False

            maintenance_id = existing.get("maintenance_id")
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
                    return False

                db.execute(
                    """
                    UPDATE maintenance_records
                    SET reminder_dismissed = 1
                    WHERE id = %s
                    """,
                    (maintenance_id,),
                )
                dismissal = db.fetch_one(
                    """
                    SELECT reminder_dismissed
                    FROM maintenance_records
                    WHERE id = %s
                    """,
                    (maintenance_id,),
                )
                if not dismissal or not dismissal["reminder_dismissed"]:
                    raise RuntimeError(
                        "Could not persist maintenance reminder dismissal."
                    )

            db.execute(
                "DELETE FROM tasks WHERE id = %s AND family_id = %s" + actor_filter,
                (task_id, family_id) + actor_params,
            )
            return True
    finally:
        db.close()
