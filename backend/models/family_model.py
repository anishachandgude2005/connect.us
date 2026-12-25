import secrets
import string
from config.db import get_db
from models.user_model import serialize_user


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


def get_family_by_invite_code(invite_code):
    db = get_db()
    try:
        return db.fetch_one(
            "SELECT * FROM families WHERE UPPER(invite_code) = UPPER(%s)",
            (invite_code.strip(),),
        )
    finally:
        db.close()


def create_family(name, created_by, description="", city=""):
    db = get_db()
    try:
        invite_code = _generate_invite_code()
        while db.fetch_one("SELECT id FROM families WHERE invite_code = %s", (invite_code,)):
            invite_code = _generate_invite_code()

        family_id = db.execute(
            """
            INSERT INTO families (name, description, city, invite_code, created_by)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (name.strip(), description.strip(), city.strip(), invite_code, created_by),
        )
        db.execute(
            "UPDATE users SET family_id = %s, role = %s WHERE id = %s",
            (family_id, "Family admin", created_by),
        )
        return db.fetch_one("SELECT * FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()


def update_family_details(family_id, name, description="", city=""):
    db = get_db()
    try:
        db.execute(
            "UPDATE families SET name = %s, description = %s, city = %s WHERE id = %s",
            (name.strip(), description.strip(), city.strip(), family_id),
        )
        return db.fetch_one("SELECT * FROM families WHERE id = %s", (family_id,))
    finally:
        db.close()


def join_family_by_code(user_id, invite_code, relation=""):
    db = get_db()
    try:
        family = db.fetch_one(
            "SELECT * FROM families WHERE UPPER(invite_code) = UPPER(%s)",
            (invite_code.strip(),),
        )
        if not family:
            return None

        user = db.fetch_one(
            "SELECT id, email, family_id FROM users WHERE id = %s",
            (user_id,),
        )
        if not user or user.get("family_id"):
            return None

        invitation = db.fetch_one(
            """
            SELECT id FROM family_invitations
            WHERE family_id = %s AND LOWER(email) = LOWER(%s) AND status = 'pending'
            """,
            (family["id"], user["email"]),
        )
        if not invitation:
            return None

        db.execute(
            """
            UPDATE users SET family_id = %s, role = %s, relation = %s
            WHERE id = %s AND family_id IS NULL
            """,
            (family["id"], "Member", relation.strip(), user_id),
        )

        db.execute(
            "UPDATE family_invitations SET status = 'accepted' WHERE id = %s",
            (invitation["id"],),
        )
        return family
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


def update_family_member(family_id, member_id, data):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM users WHERE id = %s AND family_id = %s",
            (member_id, family_id),
        )
        if not existing:
            return None
        db.execute(
            """
            UPDATE users
            SET full_name = %s, role = %s, relation = %s, phone = %s, date_of_birth = %s
            WHERE id = %s AND family_id = %s
            """,
            (
                data.get("full_name", existing["full_name"]).strip(),
                data.get("role", existing["role"]),
                (data.get("relation", existing.get("relation") or "") or "").strip(),
                (data.get("phone", existing.get("phone") or "") or "").strip(),
                data.get("date_of_birth") or None,
                member_id,
                family_id,
            ),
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

            if member["role"] == "Family admin":
                admins = db.fetch_one(
                    """
                    SELECT COUNT(*) AS count
                    FROM users
                    WHERE family_id = %s AND role = 'Family admin'
                    """,
                    (family_id,),
                )
                if admins["count"] <= 1:
                    return "last_admin"

            db.execute(
                """
                UPDATE users SET family_id = NULL, role = 'Member'
                WHERE id = %s AND family_id = %s
                """,
                (member_id, family_id),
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


def create_invitations(family_id, emails, invited_by):
    db = get_db()
    try:
        added = []
        for email in emails:
            clean = email.strip().lower()
            if not clean:
                continue
            exists = db.fetch_one(
                "SELECT id FROM family_invitations WHERE family_id = %s AND LOWER(email) = %s AND status = 'pending'",
                (family_id, clean),
            )
            if not exists:
                db.execute(
                    "INSERT INTO family_invitations (family_id, email, invited_by) VALUES (%s, %s, %s)",
                    (family_id, clean, invited_by),
                )
            added.append(clean)
        return added
    finally:
        db.close()


def get_family_invitations(family_id):
    db = get_db()
    try:
        return db.fetch_all(
            "SELECT id, email, status, created_at FROM family_invitations WHERE family_id = %s ORDER BY id DESC",
            (family_id,),
        )
    finally:
        db.close()
