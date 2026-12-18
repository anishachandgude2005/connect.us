import secrets
import string
from werkzeug.security import generate_password_hash
from config.db import get_db
from models.user_model import serialize_user


def _generate_invite_code():
    chars = string.ascii_uppercase + string.digits
    part = "".join(secrets.choice(chars) for _ in range(6))
    return f"FAM-{part}"


def serialize_family(row):
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row.get("description") or "",
        "city": row.get("city") or "",
        "invite_code": row["invite_code"],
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

        db.execute(
            "UPDATE users SET family_id = %s, role = %s, relation = %s WHERE id = %s",
            (family["id"], "Member", relation.strip(), user_id),
        )

        # Mark any pending invite for this user's email as accepted
        user = db.fetch_one("SELECT email FROM users WHERE id = %s", (user_id,))
        if user:
            db.execute(
                "UPDATE family_invitations SET status = 'accepted' WHERE family_id = %s AND LOWER(email) = LOWER(%s)",
                (family["id"], user["email"]),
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


def add_family_member(family_id, full_name, email, role="Member", relation="", phone="", date_of_birth=None, password=None):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT * FROM users WHERE LOWER(email) = LOWER(%s)",
            (email.strip(),),
        )
        if existing:
            if existing["family_id"] and existing["family_id"] != family_id:
                return None, "This email already belongs to another family."
            db.execute(
                """
                UPDATE users
                SET family_id = %s, full_name = %s, role = %s, relation = %s, phone = %s, date_of_birth = %s
                WHERE id = %s
                """,
                (
                    family_id,
                    full_name.strip() or existing["full_name"],
                    role or "Member",
                    relation.strip(),
                    phone.strip(),
                    date_of_birth or None,
                    existing["id"],
                ),
            )
            updated = db.fetch_one("SELECT * FROM users WHERE id = %s", (existing["id"],))
            return serialize_user(updated), ""

        # New member added by family admin; gets a default temp password until they sign in
        raw_pass = password or "Family123"
        member_id = db.execute(
            """
            INSERT INTO users (full_name, email, password_hash, is_verified, family_id, role, relation, phone, date_of_birth)
            VALUES (%s, %s, %s, 1, %s, %s, %s, %s, %s)
            """,
            (
                full_name.strip(),
                email.strip().lower(),
                generate_password_hash(raw_pass),
                family_id,
                role or "Member",
                relation.strip(),
                phone.strip(),
                date_of_birth or None,
            ),
        )
        created = db.fetch_one("SELECT * FROM users WHERE id = %s", (member_id,))
        return serialize_user(created), ""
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
                data.get("relation", existing.get("relation") or "").strip(),
                data.get("phone", existing.get("phone") or "").strip(),
                data.get("date_of_birth") or None,
                member_id,
                family_id,
            ),
        )
        updated = db.fetch_one("SELECT * FROM users WHERE id = %s", (member_id,))
        return serialize_user(updated)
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
