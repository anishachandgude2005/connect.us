import secrets
from datetime import datetime, timedelta, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from config.constants import (
    MAX_VERIFICATION_ATTEMPTS,
    RESEND_COOLDOWN_SECONDS,
    VERIFICATION_CODE_TTL_MINUTES,
)
from config.db import get_db

STORED_DATETIME_FORMAT = "%Y-%m-%d %H:%M:%S"


def serialize_user(row):
    if not row:
        return None
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "is_verified": bool(row["is_verified"]),
        "family_id": row["family_id"],
        "role": row["role"],
        "relation": row.get("relation") or "",
        "phone": row.get("phone") or "",
        "date_of_birth": str(row["date_of_birth"]) if row.get("date_of_birth") else "",
    }


def _generate_otp():
    return f"{secrets.randbelow(900000) + 100000}"


def _new_code_expiry():
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=VERIFICATION_CODE_TTL_MINUTES)
    return expires_at.strftime(STORED_DATETIME_FORMAT)


def _parse_stored_utc(value):
    # Stored without an offset but always written in UTC; attach it so comparisons are aware-vs-aware.
    return datetime.strptime(str(value)[:19], STORED_DATETIME_FORMAT).replace(tzinfo=timezone.utc)


def find_user_by_email(email):
    db = get_db()
    try:
        return db.fetch_one(
            "SELECT * FROM users WHERE LOWER(email) = LOWER(%s)",
            (email.strip(),),
        )
    finally:
        db.close()


def find_user_by_id(user_id):
    db = get_db()
    try:
        return db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
    finally:
        db.close()


def create_user(full_name, email, password, family_id=None, role="Member", is_verified=False):
    code = _generate_otp()
    expires_at = _new_code_expiry()
    password_hash = generate_password_hash(password)

    db = get_db()
    try:
        user_id = db.execute(
            """
            INSERT INTO users (full_name, email, password_hash, is_verified, verification_code, verification_expires_at, family_id, role)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                full_name.strip(),
                email.strip().lower(),
                password_hash,
                1 if is_verified else 0,
                None if is_verified else code,
                None if is_verified else expires_at,
                family_id,
                role,
            ),
        )
        user = db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        return user, code
    finally:
        db.close()


def verify_credentials(email, password):
    user = find_user_by_email(email)
    if not user:
        return None
    if not check_password_hash(user["password_hash"], password):
        return None
    return user


def verify_user_code(user_id, code):
    db = get_db()
    try:
        user = db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        if not user:
            return False, "User not found."
        if user["is_verified"]:
            return True, ""
        if not user.get("verification_code"):
            return False, "Request a new verification code."
        if (user.get("verification_attempts") or 0) >= MAX_VERIFICATION_ATTEMPTS:
            return False, "Too many incorrect attempts. Request a new code."

        if user["verification_code"] != str(code).strip():
            db.execute(
                "UPDATE users SET verification_attempts = verification_attempts + 1 WHERE id = %s",
                (user_id,),
            )
            return False, "Invalid verification code."

        expires_raw = user.get("verification_expires_at")
        if expires_raw and datetime.now(timezone.utc) > _parse_stored_utc(expires_raw):
            return False, "Verification code has expired. Please request a new one."

        db.execute(
            """
            UPDATE users
            SET is_verified = 1, verification_code = NULL, verification_attempts = 0
            WHERE id = %s
            """,
            (user_id,),
        )
        return True, ""
    finally:
        db.close()


def seconds_until_resend_allowed(user):
    """Seconds the user must still wait before another code is sent; 0 when allowed."""
    expires_raw = user.get("verification_expires_at")
    if not expires_raw:
        return 0
    issued_at = _parse_stored_utc(expires_raw) - timedelta(minutes=VERIFICATION_CODE_TTL_MINUTES)
    elapsed = (datetime.now(timezone.utc) - issued_at).total_seconds()
    return max(0, int(RESEND_COOLDOWN_SECONDS - elapsed))


def regenerate_verification_code(user_id, new_email=None):
    code = _generate_otp()
    expires_at = _new_code_expiry()
    db = get_db()
    try:
        if new_email:
            db.execute(
                """
                UPDATE users
                SET email = %s, is_verified = 0, verification_code = %s,
                    verification_expires_at = %s, verification_attempts = 0
                WHERE id = %s
                """,
                (new_email.strip().lower(), code, expires_at, user_id),
            )
        else:
            db.execute(
                """
                UPDATE users
                SET verification_code = %s, verification_expires_at = %s, verification_attempts = 0
                WHERE id = %s
                """,
                (code, expires_at, user_id),
            )
        return code
    finally:
        db.close()


def update_profile(user_id, *, full_name, phone, date_of_birth, relation):
    db = get_db()
    try:
        db.execute(
            """
            UPDATE users
            SET full_name = %s, phone = %s, date_of_birth = %s, relation = %s
            WHERE id = %s
            """,
            (full_name, phone, date_of_birth, relation, user_id),
        )
        return db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
    finally:
        db.close()
