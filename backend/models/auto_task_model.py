"""Helpers shared by the tasks the app creates itself (document renewals and maintenance visits)."""
from config.constants import ACCOUNT_STATUS_ACTIVE, ROLE_ADMIN

AUTO_TASK_COLUMNS = ("title", "description", "assigned_to", "priority", "due_date")
# The column naming each kind of source record; never taken from user input.
AUTO_TASK_SOURCE_COLUMNS = ("document_id", "maintenance_id")


def auto_task_assignee(db, family_id, preferred_user_id):
    """The preferred user while they are in the family, otherwise the longest-standing admin. Only people who have
    set up their account count: someone an admin added can't sign in to see the task yet."""
    return db.fetch_one(
        """
        SELECT id, full_name FROM users
        WHERE family_id = %s AND account_status = %s AND (id = %s OR role = %s)
        ORDER BY CASE WHEN id = %s THEN 0 ELSE 1 END, id
        LIMIT 1
        """,
        (family_id, ACCOUNT_STATUS_ACTIVE, preferred_user_id, ROLE_ADMIN, preferred_user_id),
    )


def save_auto_task(db, family_id, open_task_id, details, *, source_column, source_id):
    """Update the source's open task, or add one. `details` holds AUTO_TASK_COLUMNS.

    Automatic tasks have no creator (ERD: created_by NULL); the source column says where they came from.
    """
    if source_column not in AUTO_TASK_SOURCE_COLUMNS:
        raise ValueError(f"Unknown automatic task source: {source_column}")
    values = tuple(details[column] for column in AUTO_TASK_COLUMNS)
    if open_task_id:
        assignments = ", ".join(f"{column} = %s" for column in AUTO_TASK_COLUMNS)
        db.execute(
            f"UPDATE tasks SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = %s",
            (*values, open_task_id),
        )
        return
    db.execute(
        f"INSERT INTO tasks ({', '.join(AUTO_TASK_COLUMNS)}, family_id, {source_column}, is_auto_generated) "
        f"VALUES ({', '.join(['%s'] * len(AUTO_TASK_COLUMNS))}, %s, %s, 1)",
        (*values, family_id, source_id),
    )
