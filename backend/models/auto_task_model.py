"""Helpers shared by the tasks the app creates itself (document renewals and maintenance visits)."""
from config.constants import ROLE_ADMIN


def auto_task_assignee(db, family_id, preferred_user_id):
    """The preferred user while they are in the family, otherwise the longest-standing admin."""
    return db.fetch_one(
        """
        SELECT id, full_name FROM users
        WHERE family_id = %s AND (id = %s OR role = %s)
        ORDER BY CASE WHEN id = %s THEN 0 ELSE 1 END, id
        LIMIT 1
        """,
        (family_id, preferred_user_id, ROLE_ADMIN, preferred_user_id),
    )
