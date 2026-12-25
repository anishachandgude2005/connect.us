import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from config.constants import (
    ACCOUNT_SETUP_TTL_DAYS,
    ACCOUNT_STATUS_ACTIVE,
    ACCOUNT_STATUS_INVITED,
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
        "account_status": row.get("account_status") or ACCOUNT_STATUS_ACTIVE,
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


def _hash_setup_token(token):
    return hashlib.sha256(token.encode()).hexdigest()


def _store_setup_token(db, user_id):
    """Replaces the user's set-password link with a new one and returns its token; only a hash is stored."""
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=ACCOUNT_SETUP_TTL_DAYS)
    db.execute("DELETE FROM account_setup_tokens WHERE user_id = %s", (user_id,))
    db.execute(
        "INSERT INTO account_setup_tokens (user_id, token_hash, expires_at) VALUES (%s, %s, %s)",
        (user_id, _hash_setup_token(token), expires_at.strftime(STORED_DATETIME_FORMAT)),
    )
    return token


def create_invited_user(full_name, email, family_id, role, relation):
    """An account a family admin adds. The person verifies their email with a code, then sets a password from the
    emailed link; until then the account has no usable password.

    Returns the user, the link's token and the verification code.
    """
    code = _generate_otp()
    db = get_db()
    try:
        with db.transaction():
            user_id = db.execute(
                """
                INSERT INTO users (full_name, email, password_hash, is_verified, verification_code,
                                   verification_expires_at, account_status, family_id, role, relation)
                VALUES (%s, %s, %s, 0, %s, %s, %s, %s, %s, %s)
                """,
                (
                    full_name.strip(),
                    email.strip().lower(),
                    generate_password_hash(secrets.token_urlsafe(32)),
                    code,
                    _new_code_expiry(),
                    ACCOUNT_STATUS_INVITED,
                    family_id,
                    role,
                    relation,
                ),
            )
            token = _store_setup_token(db, user_id)
            user = db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
        return user, token, code
    finally:
        db.close()


def renew_setup_token(user_id):
    """A fresh set-password link for an invited user; the old link stops working."""
    db = get_db()
    try:
        with db.transaction():
            return _store_setup_token(db, user_id)
    finally:
        db.close()


def find_user_by_setup_token(token):
    """The invited user a set-password link belongs to, or None when the link is unknown, used or expired."""
    if not token:
        return None
    db = get_db()
    try:
        row = db.fetch_one(
            """
            SELECT u.*, t.expires_at AS setup_expires_at
            FROM account_setup_tokens t
            JOIN users u ON u.id = t.user_id
            WHERE t.token_hash = %s AND u.account_status = %s
            """,
            (_hash_setup_token(token), ACCOUNT_STATUS_INVITED),
        )
    finally:
        db.close()
    if not row or datetime.now(timezone.utc) > _parse_stored_utc(row["setup_expires_at"]):
        return None
    return row


def complete_account_setup(user_id, password):
    """Sets the password chosen from the emailed link and activates the account. Only an invited user who has
    already verified their email with its code is changed.
    """
    db = get_db()
    try:
        with db.transaction():
            db.execute(
                """
                UPDATE users
                SET password_hash = %s, account_status = %s,
                    verification_code = NULL, verification_expires_at = NULL, verification_attempts = 0
                WHERE id = %s AND account_status = %s AND is_verified = 1
                """,
                (generate_password_hash(password), ACCOUNT_STATUS_ACTIVE, user_id, ACCOUNT_STATUS_INVITED),
            )
            db.execute("DELETE FROM account_setup_tokens WHERE user_id = %s", (user_id,))
            return db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,))
    finally:
        db.close()
