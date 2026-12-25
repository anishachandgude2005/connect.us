from config.db import get_db


def list_emergency_profiles(family_id, user_id=None):
    db = get_db()
    try:
        ownership_filter = ""
        params = [family_id]
        if user_id is not None:
            ownership_filter = " AND user_id = %s"
            params.append(user_id)
        return db.fetch_all(
            "SELECT * FROM emergency_profiles WHERE family_id = %s"
            + ownership_filter
            + " ORDER BY member_name ASC",
            tuple(params),
        )
    finally:
        db.close()


def create_emergency_profile(family_id, data):
    db = get_db()
    try:
        user_id = data.get("user_id") or None
        if user_id is not None:
            if isinstance(user_id, bool):
                raise ValueError("Selected member does not belong to this family.")
            try:
                user_id = int(user_id)
            except (OverflowError, TypeError, ValueError):
                raise ValueError("Selected member does not belong to this family.")
            member = db.fetch_one(
                "SELECT id FROM users WHERE id = %s AND family_id = %s",
                (user_id, family_id),
            )
            if not member:
                raise ValueError("Selected member does not belong to this family.")
        profile_id = db.execute(
            """
            INSERT INTO emergency_profiles (
                family_id, user_id, member_name, relation, blood_group,
                allergies, medications, medical_conditions,
                emergency_contact_name, emergency_contact_relation, emergency_contact_phone
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                family_id,
                user_id,
                data["member_name"].strip(),
                data.get("relation", "").strip(),
                data["blood_group"].strip().upper(),
                data.get("allergies", "").strip(),
                data.get("medications", "").strip(),
                data.get("medical_conditions", "").strip(),
                data["emergency_contact_name"].strip(),
                data.get("emergency_contact_relation", "").strip(),
                data["emergency_contact_phone"].strip(),
            ),
        )
        return db.fetch_one("SELECT * FROM emergency_profiles WHERE id = %s", (profile_id,))
    finally:
        db.close()


def update_emergency_profile(family_id, profile_id, data, user_id=None):
    db = get_db()
    try:
        ownership_filter = ""
        params = [profile_id, family_id]
        if user_id is not None:
            ownership_filter = " AND user_id = %s"
            params.append(user_id)
        existing = db.fetch_one(
            "SELECT * FROM emergency_profiles WHERE id = %s AND family_id = %s"
            + ownership_filter,
            tuple(params),
        )
        if not existing:
            return None

        update_params = [
            data.get("member_name", existing["member_name"]).strip(),
            data.get("relation", existing.get("relation") or "").strip(),
            data.get("blood_group", existing["blood_group"]).strip().upper(),
            data.get("allergies", existing.get("allergies") or "").strip(),
            data.get("medications", existing.get("medications") or "").strip(),
            data.get("medical_conditions", existing.get("medical_conditions") or "").strip(),
            data.get("emergency_contact_name", existing["emergency_contact_name"]).strip(),
            data.get("emergency_contact_relation", existing.get("emergency_contact_relation") or "").strip(),
            data.get("emergency_contact_phone", existing["emergency_contact_phone"]).strip(),
            profile_id,
            family_id,
        ]
        if user_id is not None:
            update_params.append(user_id)

        db.execute(
            """
            UPDATE emergency_profiles
            SET member_name = %s,
                relation = %s,
                blood_group = %s,
                allergies = %s,
                medications = %s,
                medical_conditions = %s,
                emergency_contact_name = %s,
                emergency_contact_relation = %s,
                emergency_contact_phone = %s,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND family_id = %s
            """
            + ownership_filter,
            tuple(update_params),
        )
        return db.fetch_one("SELECT * FROM emergency_profiles WHERE id = %s", (profile_id,))
    finally:
        db.close()


def delete_emergency_profile(family_id, profile_id, user_id=None):
    db = get_db()
    try:
        ownership_filter = ""
        params = [profile_id, family_id]
        if user_id is not None:
            ownership_filter = " AND user_id = %s"
            params.append(user_id)
        existing = db.fetch_one(
            "SELECT id FROM emergency_profiles WHERE id = %s AND family_id = %s"
            + ownership_filter,
            tuple(params),
        )
        if not existing:
            return False
        db.execute(
            "DELETE FROM emergency_profiles WHERE id = %s AND family_id = %s"
            + ownership_filter,
            tuple(params),
        )
        return True
    finally:
        db.close()
