import os
import re
from functools import wraps
from dotenv import load_dotenv
from flask import request, jsonify, g
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

from config.constants import ACCOUNT_STATUS_ACTIVE, ROLE_ADMIN

# app.py imports the blueprints, and so this module, before its own load_dotenv() call.
# Loading here keeps SECRET_KEY from backend/.env however the app is started.
load_dotenv()

# Values published in this repository; a token signed with one of them can be forged by anyone.
PUBLIC_PLACEHOLDER_SECRET_KEYS = {"connect-us-dev-secret-key", "change-this-in-production"}

SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY.strip() or SECRET_KEY in PUBLIC_PLACEHOLDER_SECRET_KEYS:
    raise RuntimeError(
        "SECRET_KEY must be set to a unique random value in backend/.env or the environment. "
        "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
    )

# The verification code is the proof of mailbox ownership, so it may reach the API caller
# only when a developer without SMTP opts in explicitly.
EXPOSE_DEV_VERIFICATION_CODE = os.getenv("EXPOSE_DEV_VERIFICATION_CODE", "").strip().lower() in {
    "1",
    "true",
    "yes",
}

TOKEN_SALT = "connect-us-auth"
TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days

_serializer = URLSafeTimedSerializer(SECRET_KEY)


def generate_token(user_id):
    return _serializer.dumps({"user_id": user_id}, salt=TOKEN_SALT)


def verify_token(token):
    try:
        data = _serializer.loads(token, salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE)
        return data.get("user_id")
    except (BadSignature, SignatureExpired):
        return None


def validate_password(password):
    """Validate password rules: 8+ chars, at least one letter and one number."""
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Za-z]", password):
        return False, "Password must include at least one letter."
    if not re.search(r"\d", password):
        return False, "Password must include at least one number."
    return True, ""


def validate_email(email):
    if not email:
        return False
    return bool(re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email.strip()))


INACTIVE_ACCOUNT_MESSAGE = "This account is not active. Contact your family admin."


def is_account_active(user):
    return user.get("account_status", ACCOUNT_STATUS_ACTIVE) == ACCOUNT_STATUS_ACTIVE


def auth_required(fn):
    """Protect routes with Bearer token authentication."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Authentication required."}), 401

        token = auth_header.split(" ", 1)[1].strip()
        user_id = verify_token(token)
        if not user_id:
            return jsonify({"error": "Invalid or expired session token."}), 401

        from models.user_model import find_user_by_id

        user = find_user_by_id(user_id)
        if not user:
            return jsonify({"error": "User account not found."}), 401
        if not is_account_active(user):
            return jsonify({"error": INACTIVE_ACCOUNT_MESSAGE}), 403

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def family_required(fn):
    """Require an authenticated user who already belongs to a family."""

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        if not g.current_user.get("family_id"):
            return jsonify({"error": "Create or join a family first."}), 403
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    """Require a family member with the canonical family-admin role."""

    @wraps(fn)
    @family_required
    def wrapper(*args, **kwargs):
        if g.current_user.get("role") != ROLE_ADMIN:
            return jsonify({"error": "Family admin privileges required."}), 403
        return fn(*args, **kwargs)

    return wrapper
