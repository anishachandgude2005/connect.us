import secrets
import string
from config.constants import ROLE_ADMIN, ROLE_MEMBER
from config.db import get_db
from config.pagination import fetch_page, search_filter
from models.user_model import serialize_user

JOINED = "joined"
FAMILY_NOT_FOUND = "family_not_found"
EMAIL_NOT_VERIFIED = "email_not_verified"
ALREADY_IN_FAMILY = "already_in_family"

MEMBER_SEARCH_COLUMNS = ("full_name", "email", "relation", "phone")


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
    db = get_db()
    try:
        with db.transaction():
            member = db.fetch_one(
                "SELECT id, role FROM users WHERE id = %s AND family_id = %s",
                (member_id, family_id),
            )
            if not member:
                return "not_found"

            if member["role"] == ROLE_ADMIN:
                admins = db.fetch_one(
                    """
                    SELECT COUNT(*) AS count
                    FROM users
                    WHERE family_id = %s AND role = %s
                    """,
                    (family_id, ROLE_ADMIN),
                )
                if admins["count"] <= 1:
                    return "last_admin"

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
            return "removed"
    finally:
        db.close()
