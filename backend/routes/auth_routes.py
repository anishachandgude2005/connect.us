from flask import Blueprint, request, jsonify, g
from config.auth_utils import (
    auth_required,
    generate_token,
    validate_email,
    validate_password,
)
from models.user_model import (
    create_user,
    find_user_by_email,
    find_user_by_id,
    regenerate_verification_code,
    serialize_user,
    verify_credentials,
    verify_user_code,
)
from models.family_model import get_family_by_id, serialize_family

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/signup", methods=["POST"])
def signup():
    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip()
    password = data.get("password") or ""
    confirm_password = data.get("confirm_password") or ""

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if not validate_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    valid, message = validate_password(password)
    if not valid:
        return jsonify({"error": message}), 400

    if password != confirm_password:
        return jsonify({"error": "Passwords do not match."}), 400

    if find_user_by_email(email):
        return jsonify({"error": "An account with this email already exists."}), 409

    user, code = create_user(full_name, email, password)
    token = generate_token(user["id"])

    # Log OTP in server console for local development without SMTP
    print(f"[Connect.us Auth] Verification code for {email}: {code}")

    return (
        jsonify(
            {
                "token": token,
                "user": serialize_user(user),
                "family": None,
                "dev_verification_code": code,
            }
        ),
        201,
    )


@auth_bp.route("/verify-email", methods=["POST"])
@auth_required
def verify_email():
    data = request.get_json() or {}
    code = (data.get("code") or "").strip()

    if len(code) != 6 or not code.isdigit():
        return jsonify({"error": "Enter the 6-digit verification code."}), 400

    ok, err = verify_user_code(g.current_user["id"], code)
    if not ok:
        return jsonify({"error": err}), 400

    updated_user = find_user_by_id(g.current_user["id"])
    family = get_family_by_id(updated_user.get("family_id"))
    return jsonify(
        {
            "message": "Email verified successfully.",
            "user": serialize_user(updated_user),
            "family": serialize_family(
                family,
                include_invite_code=updated_user.get("role") == "Family admin",
            ),
        }
    )


@auth_bp.route("/resend-code", methods=["POST"])
@auth_required
def resend_code():
    code = regenerate_verification_code(g.current_user["id"])
    print(f"[Connect.us Auth] Resent code for {g.current_user['email']}: {code}")
    return jsonify(
        {
            "message": "A new verification code has been sent.",
            "dev_verification_code": code,
        }
    )


@auth_bp.route("/change-email", methods=["POST"])
@auth_required
def change_email():
    data = request.get_json() or {}
    new_email = (data.get("email") or "").strip()

    if not validate_email(new_email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    existing = find_user_by_email(new_email)
    if existing and existing["id"] != g.current_user["id"]:
        return jsonify({"error": "That email is already registered."}), 409

    code = regenerate_verification_code(g.current_user["id"], new_email=new_email)
    updated_user = find_user_by_id(g.current_user["id"])
    print(f"[Connect.us Auth] Updated email to {new_email}, code: {code}")

    return jsonify(
        {
            "user": serialize_user(updated_user),
            "dev_verification_code": code,
        }
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = verify_credentials(email, password)
    if not user:
        return jsonify({"error": "Invalid email or password."}), 401

    token = generate_token(user["id"])
    family = get_family_by_id(user.get("family_id"))

    response = {
        "token": token,
        "user": serialize_user(user),
        "family": serialize_family(
            family, include_invite_code=user.get("role") == "Family admin"
        ),
    }

    if not user["is_verified"]:
        code = regenerate_verification_code(user["id"])
        print(f"[Connect.us Auth] Verification code for {email}: {code}")
        response["dev_verification_code"] = code

    return jsonify(response)


@auth_bp.route("/me", methods=["GET"])
@auth_required
def me():
    family = get_family_by_id(g.current_user.get("family_id"))
    return jsonify(
        {
            "user": serialize_user(g.current_user),
            "family": serialize_family(
                family,
                include_invite_code=g.current_user.get("role") == "Family admin",
            ),
        }
    )
