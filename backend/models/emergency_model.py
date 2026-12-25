from config.constants import EMERGENCY_STATUS_ADDED, EMERGENCY_STATUS_MISSING
from config.db import get_db, is_unique_constraint_error
from config.pagination import fetch_page, search_filter
from config.timestamps import to_utc_iso

# Outcomes of add_emergency_contact.
CONTACT_ADDED = "added"
PROFILE_REQUIRED = "profile_required"

EMERGENCY_SEARCH_COLUMNS = ("u.full_name", "u.relation", "ep.blood_group")
EMERGENCY_STATUS_SQL = {
    EMERGENCY_STATUS_ADDED: " AND ep.id IS NOT NULL",
    EMERGENCY_STATUS_MISSING: " AND ep.id IS NULL",
}

# Every family member appears, with or without a profile, so gaps are visible.
MEMBER_PROFILE_SELECT = """
    SELECT u.id AS user_id, u.full_name, u.relation,
           ep.id AS profile_id, ep.blood_group, ep.allergies, ep.medications,
           ep.medical_conditions, ep.updated_at
"""
MEMBER_PROFILE_FROM = " FROM users u LEFT JOIN emergency_profiles ep ON ep.user_id = u.id"
CONTACT_COLUMNS = "c.id, c.profile_id, c.contact_name, c.contact_phone, c.relationship"
TOUCH_PROFILE_SQL = "UPDATE emergency_profiles SET updated_at = CURRENT_TIMESTAMP WHERE id = %s"


def serialize_contact(row):
    return {
        "id": row["id"],
        "contact_name": row["contact_name"],
        "contact_phone": row["contact_phone"],
        "relationship": row.get("relationship") or "",
    }


def _serialize_member_profile(row, contacts_by_profile):
    profile_id = row["profile_id"]
    return {
        "user_id": row["user_id"],
        "full_name": row["full_name"],
        "relation": row.get("relation") or "",
        "has_profile": profile_id is not None,
        "blood_group": row.get("blood_group") or "",
        "allergies": row.get("allergies") or "",
        "medications": row.get("medications") or "",
        "medical_conditions": row.get("medical_conditions") or "",
        "updated_at": to_utc_iso(row.get("updated_at")),
        "contacts": contacts_by_profile.get(profile_id, []),
    }


def _contacts_by_profile(db, profile_ids):
    """One query for every listed profile's contacts, instead of one per card."""
    if not profile_ids:
        return {}
    placeholders = ", ".join(["%s"] * len(profile_ids))
    rows = db.fetch_all(
        f"SELECT {CONTACT_COLUMNS} FROM emergency_contacts c "
        f"WHERE c.profile_id IN ({placeholders}) ORDER BY c.id ASC",
        tuple(profile_ids),
    )
    grouped = {}
    for row in rows:
        grouped.setdefault(row["profile_id"], []).append(serialize_contact(row))
    return grouped


def _member_profile(db, user_id):
    row = db.fetch_one(MEMBER_PROFILE_SELECT + MEMBER_PROFILE_FROM + " WHERE u.id = %s", (user_id,))
    if not row:
        return None
    contacts = _contacts_by_profile(db, [row["profile_id"]] if row["profile_id"] else [])
    return _serialize_member_profile(row, contacts)


def list_family_emergency_profiles(family_id, list_params, status=None):
    search_sql, search_params = search_filter(EMERGENCY_SEARCH_COLUMNS, list_params.search)
    from_sql = (
        MEMBER_PROFILE_FROM
        + " WHERE u.family_id = %s"
        + search_sql
        + EMERGENCY_STATUS_SQL.get(status, "")
    )
    db = get_db()
    try:
        rows, pagination = fetch_page(
            db,
            select_sql=MEMBER_PROFILE_SELECT,
            from_sql=from_sql,
            params=(family_id, *search_params),
            list_params=list_params,
        )
        contacts = _contacts_by_profile(db, [row["profile_id"] for row in rows if row["profile_id"]])
        return [_serialize_member_profile(row, contacts) for row in rows], pagination
    finally:
        db.close()


def get_emergency_profile(user_id):
    db = get_db()
    try:
        return _member_profile(db, user_id)
    finally:
        db.close()


def save_emergency_profile(user_id, *, blood_group, allergies, medications, medical_conditions):
    """Create the user's profile on first save, update it afterwards."""
    details = (blood_group, allergies, medications, medical_conditions)
    db = get_db()
    try:
        existing = db.fetch_one("SELECT id FROM emergency_profiles WHERE user_id = %s", (user_id,))
        if not existing:
            try:
                db.execute(
                    """
                    INSERT INTO emergency_profiles (
                        blood_group, allergies, medications, medical_conditions, user_id
                    )
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (*details, user_id),
                )
                return _member_profile(db, user_id)
            except Exception as error:
                # A second tab saved first; fall through and update that row instead.
                if not is_unique_constraint_error(error):
                    raise
        db.execute(
            """
            UPDATE emergency_profiles
            SET blood_group = %s, allergies = %s, medications = %s,
                medical_conditions = %s, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = %s
            """,
            (*details, user_id),
        )
        return _member_profile(db, user_id)
    finally:
        db.close()


def _own_contact(db, user_id, contact_id):
    return db.fetch_one(
        f"SELECT {CONTACT_COLUMNS} FROM emergency_contacts c "
        "JOIN emergency_profiles ep ON ep.id = c.profile_id "
        "WHERE c.id = %s AND ep.user_id = %s",
        (contact_id, user_id),
    )


def add_emergency_contact(user_id, *, contact_name, contact_phone, relationship):
    """Returns (outcome, contact). Contacts hang off the profile, so it must be saved first."""
    db = get_db()
    try:
        with db.transaction():
            profile = db.fetch_one("SELECT id FROM emergency_profiles WHERE user_id = %s", (user_id,))
            if not profile:
                return PROFILE_REQUIRED, None
            contact_id = db.execute(
                """
                INSERT INTO emergency_contacts (profile_id, contact_name, contact_phone, relationship)
                VALUES (%s, %s, %s, %s)
                """,
                (profile["id"], contact_name, contact_phone, relationship),
            )
            # Contacts are part of the emergency information, so they count as an update.
            db.execute(TOUCH_PROFILE_SQL, (profile["id"],))
        return CONTACT_ADDED, serialize_contact(_own_contact(db, user_id, contact_id))
    finally:
        db.close()


def update_emergency_contact(user_id, contact_id, *, contact_name, contact_phone, relationship):
    """Returns the updated contact, or None when it is not one of the user's contacts."""
    db = get_db()
    try:
        with db.transaction():
            contact = _own_contact(db, user_id, contact_id)
            if not contact:
                return None
            db.execute(
                """
                UPDATE emergency_contacts
                SET contact_name = %s, contact_phone = %s, relationship = %s
                WHERE id = %s
                """,
                (contact_name, contact_phone, relationship, contact_id),
            )
            db.execute(TOUCH_PROFILE_SQL, (contact["profile_id"],))
        return serialize_contact(_own_contact(db, user_id, contact_id))
    finally:
        db.close()


def delete_emergency_contact(user_id, contact_id):
    """Returns False when the contact is not one of the user's contacts."""
    db = get_db()
    try:
        with db.transaction():
            contact = _own_contact(db, user_id, contact_id)
            if not contact:
                return False
            db.execute("DELETE FROM emergency_contacts WHERE id = %s", (contact_id,))
            db.execute(TOUCH_PROFILE_SQL, (contact["profile_id"],))
        return True
    finally:
        db.close()
