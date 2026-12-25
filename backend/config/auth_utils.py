import os
import re
from functools import wraps
from flask import request, jsonify, g
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

SECRET_KEY = os.getenv("SECRET_KEY", "connect-us-dev-secret-key")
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

        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    """Require an authenticated user with the canonical family-admin role."""

    @wraps(fn)
    @auth_required
    def wrapper(*args, **kwargs):
        if g.current_user.get("role") != "Family admin":
            return jsonify({"error": "Family admin privileges required."}), 403
        return fn(*args, **kwargs)

    return wrapper
