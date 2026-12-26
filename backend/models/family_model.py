import secrets
import string
from config.constants import ACCOUNT_STATUS_ACTIVE, ACCOUNT_STATUS_INVITED, ROLE_ADMIN, ROLE_MEMBER
from config.db import get_db
from config.pagination import fetch_page, search_filter
from config.validation import ValidationError
from models.user_model import serialize_user

JOINED = "joined"
FAMILY_NOT_FOUND = "family_not_found"
EMAIL_NOT_VERIFIED = "email_not_verified"
ALREADY_IN_FAMILY = "already_in_family"

MEMBER_REMOVED = "removed"
MEMBER_NOT_FOUND = "not_found"
LAST_ADMIN = "last_admin"
INVITE_CANCELLED = "invite_cancelled"
INVITED_HAS_TASKS = "invited_has_tasks"

MEMBER_SEARCH_COLUMNS = ("full_name", "email", "relation", "phone")


def check_assignable_member(db, family_id, user_id, current_id, not_in_family_message):
    """Raises ValidationError unless `user_id` can be given a task or document: someone in the family who has set up
    their account. Members an admin added who haven't yet can't sign in to see it. The person the record already
    has (`current_id`) is still accepted, so editing an older record keeps them. Runs on the caller's connection.
    """
    member = db.fetch_one(
        "SELECT full_name, account_status FROM users WHERE id = %s AND family_id = %s", (user_id, family_id)
    )
    if not member:
        raise ValidationError(not_in_family_message)
    if member["account_status"] == ACCOUNT_STATUS_INVITED and user_id != current_id:
        raise ValidationError(
            f"{member['full_name']} hasn't set up their account yet. Choose someone who has, or resend their invite."
        )


def _generate_invite_code():
    chars = string.ascii_uppercase + string.digits
    part = "".join(secrets.choice(chars) for _ in range(6))
    return f"FAM-{part}"


def serialize_family(row, include_invite_code=True):
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row.get("description") or "",
        "city": row.get("city") or "",
        "invite_code": row["invite_code"] if include_invite_code else None,
        "created_by": row["created_by"],
    }


def get_family_by_id(family_id):
    if not family_id:
        return None
    db = get_db()
    try:
        return db.fetch_one("SELECT * FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()


def create_family(name, created_by, description="", city=""):
    db = get_db()
    try:
        with db.transaction():
            invite_code = _generate_invite_code()
            while db.fetch_one("SELECT id FROM families WHERE invite_code = %s", (invite_code,)):
                invite_code = _generate_invite_code()

            family_id = db.execute(
                """
                INSERT INTO families (name, description, city, invite_code, created_by)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (name, description, city, invite_code, created_by),
            )
            db.execute(
                "UPDATE users SET family_id = %s, role = %s WHERE id = %s",
                (family_id, ROLE_ADMIN, created_by),
            )
            return db.fetch_one("SELECT * FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()


def update_family_details(family_id, name, description="", city=""):
    db = get_db()
    try:
        db.execute(
            "UPDATE families SET name = %s, description = %s, city = %s WHERE id = %s",
            (name, description, city, family_id),
        )
        return db.fetch_one("SELECT * FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()


def join_family_by_code(user_id, invite_code, relation=""):
    """Join the family that owns `invite_code`. Returns (outcome, family)."""
    db = get_db()
    try:
        with db.transaction():
            family = db.fetch_one(
                "SELECT * FROM families WHERE UPPER(invite_code) = UPPER(%s)",
                (invite_code.strip(),),
            )
            if not family:
                return FAMILY_NOT_FOUND, None

            user = db.fetch_one(
                "SELECT id, family_id, is_verified FROM users WHERE id = %s",
                (user_id,),
            )
            if not user or user.get("family_id"):
                return ALREADY_IN_FAMILY, None
            if not user.get("is_verified"):
                return EMAIL_NOT_VERIFIED, None

            db.execute(
                """
                UPDATE users SET family_id = %s, role = %s, relation = %s
                WHERE id = %s AND family_id IS NULL
                """,
                (family["id"], ROLE_MEMBER, relation, user_id),
            )
            return JOINED, family
    finally:
        db.close()


def get_family_members(family_id):
    db = get_db()
    try:
        rows = db.fetch_all(
            "SELECT * FROM users WHERE family_id = %s ORDER BY id ASC",
            (family_id,),
        )
        return [serialize_user(r) for r in rows]
    finally:
        db.close()


def list_family_members(family_id, list_params, role=None):
    search_sql, search_params = search_filter(MEMBER_SEARCH_COLUMNS, list_params.search)
    from_sql = " FROM users WHERE family_id = %s" + search_sql
    params = (family_id, *search_params)
    if role:
        from_sql += " AND role = %s"
        params += (role,)

    db = get_db()
    try:
        rows, pagination = fetch_page(
            db,
            select_sql="SELECT *",
            from_sql=from_sql,
            params=params,
            list_params=list_params,
        )
        return [serialize_user(row) for row in rows], pagination
    finally:
        db.close()


def update_family_member(family_id, member_id, role, relation):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT id FROM users WHERE id = %s AND family_id = %s",
            (member_id, family_id),
        )
        if not existing:
            return None
        db.execute(
            "UPDATE users SET role = %s, relation = %s WHERE id = %s AND family_id = %s",
            (role, relation, member_id, family_id),
        )
        updated = db.fetch_one(
            "SELECT * FROM users WHERE id = %s AND family_id = %s",
            (member_id, family_id),
        )
        return serialize_user(updated)
    finally:
        db.close()


def remove_family_member(family_id, member_id):
    """Takes a member out of the family; their account stays. Someone who never set up their account was only
    invited, so removing them cancels the invitation and deletes the account, unless tasks are still assigned to them.
    """
    db = get_db()
    try:
        with db.transaction():
            member = db.fetch_one(
                "SELECT id, role, account_status FROM users WHERE id = %s AND family_id = %s",
                (member_id, family_id),
            )
            if not member:
                return MEMBER_NOT_FOUND

            if member["account_status"] == ACCOUNT_STATUS_INVITED:
                assigned = db.fetch_one("SELECT COUNT(*) AS count FROM tasks WHERE assigned_to = %s", (member_id,))
                if assigned["count"]:
                    return INVITED_HAS_TASKS
                db.execute("DELETE FROM users WHERE id = %s AND family_id = %s", (member_id, family_id))
                return INVITE_CANCELLED

            if member["role"] == ROLE_ADMIN:
                # An invited admin can't manage anything yet, so only active admins keep the family running.
                admins = db.fetch_one(
                    """
                    SELECT COUNT(*) AS count
                    FROM users
                    WHERE family_id = %s AND role = %s AND account_status = %s
                    """,
                    (family_id, ROLE_ADMIN, ACCOUNT_STATUS_ACTIVE),
                )
                if admins["count"] <= 1:
                    return LAST_ADMIN

            db.execute(
                """
                UPDATE users SET family_id = NULL, role = %s
                WHERE id = %s AND family_id = %s
                """,
                (ROLE_MEMBER, member_id, family_id),
            )
            removed = db.fetch_one(
                "SELECT id FROM users WHERE id = %s AND family_id IS NULL",
                (member_id,),
            )
            if not removed:
                raise RuntimeError("Could not remove the member from the family.")
            return MEMBER_REMOVED
    finally:
        db.close()


def can_delete_family(user, family):
    """Only the family's creator or one of its admins may delete it, and only while they belong to it."""
    return user.get("family_id") == family["id"] and (
        user["id"] == family["created_by"] or user.get("role") == ROLE_ADMIN
    )


# Cleared by family_id once the tasks and visits that point at them are gone.
FAMILY_RECORD_TABLES = ("appliances", "documents", "purchase_requests", "events")


def delete_family(family_id):
    """Deletes the family and everything recorded in it. Members keep their accounts, medical details and
    emergency contacts, and go back to creating or joining a family. Invited people who never set up their
    account are deleted with it. Explicit deletes, because the SQLite schema has no family foreign keys.
    """
    db = get_db()
    try:
        with db.transaction():
            # Every notification is about a family record, so none would still lead anywhere.
            db.execute(
                "DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE family_id = %s)",
                (family_id,),
            )
            db.execute(
                "DELETE FROM email_logs WHERE task_id IN (SELECT id FROM tasks WHERE family_id = %s)",
                (family_id,),
            )
            db.execute("DELETE FROM tasks WHERE family_id = %s", (family_id,))
            db.execute(
                "DELETE FROM maintenance_records WHERE appliance_id IN (SELECT id FROM appliances WHERE family_id = %s)",
                (family_id,),
            )
            for table in FAMILY_RECORD_TABLES:
                db.execute(f"DELETE FROM {table} WHERE family_id = %s", (family_id,))
            db.execute(
                "DELETE FROM users WHERE family_id = %s AND account_status = %s",
                (family_id, ACCOUNT_STATUS_INVITED),
            )
            db.execute("UPDATE users SET family_id = NULL, role = %s WHERE family_id = %s", (ROLE_MEMBER, family_id))
            db.execute("DELETE FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()
