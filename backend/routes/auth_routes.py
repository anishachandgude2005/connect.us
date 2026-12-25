from flask import Blueprint, jsonify, g
from config.auth_utils import (
    EXPOSE_DEV_VERIFICATION_CODE,
    INACTIVE_ACCOUNT_MESSAGE,
    auth_required,
    generate_token,
    is_account_active,
    validate_email,
    validate_password,
)
from config.constants import ROLE_ADMIN, VERIFICATION_CODE_TTL_MINUTES
from config.mailer import send_email
from config.validation import json_body, required_text
from models.user_model import (
    create_user,
    find_user_by_email,
    find_user_by_id,
    regenerate_verification_code,
    seconds_until_resend_allowed,
    serialize_user,
    verify_credentials,
    verify_user_code,
)
from models.family_model import get_family_by_id, serialize_family

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_MAX_LENGTH = 180


def _send_verification_code(email, code):
    """Email the code. Returns the response fields that also expose it, only when local development enables that."""
    send_email(
        email,
        "Your Connect.us verification code",
        f"Your Connect.us verification code is {code}. It expires in {VERIFICATION_CODE_TTL_MINUTES} minutes.\n\n"
        "If you did not ask for it, you can ignore this email.",
    )
    return {"dev_verification_code": code} if EXPOSE_DEV_VERIFICATION_CODE else {}


def _session_payload(user):
    family = get_family_by_id(user.get("family_id"))
    return {
        "user": serialize_user(user),
        "family": serialize_family(family, include_invite_code=user.get("role") == ROLE_ADMIN),
    }


def _valid_email(data):
    email = required_text(data, "email", "Email", EMAIL_MAX_LENGTH)
    if not validate_email(email):
        return None
    return email


@auth_bp.route("/signup", methods=["POST"])
def signup():
    data = json_body()
    full_name = required_text(data, "full_name", "Full name", 120)
    email = _valid_email(data)
    password = data.get("password") or ""
    confirm_password = data.get("confirm_password") or ""

    if not email:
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

    return (
        jsonify(
            {
                "token": token,
                "user": serialize_user(user),
                "family": None,
                **_send_verification_code(email, code),
            }
        ),
        201,
    )


@auth_bp.route("/verify-email", methods=["POST"])
@auth_required
def verify_email():
    code = str(json_body().get("code") or "").strip()

    if len(code) != 6 or not code.isdigit():
        return jsonify({"error": "Enter the 6-digit verification code."}), 400

    ok, err = verify_user_code(g.current_user["id"], code)
    if not ok:
        return jsonify({"error": err}), 400

    updated_user = find_user_by_id(g.current_user["id"])
    return jsonify({"message": "Email verified successfully.", **_session_payload(updated_user)})


@auth_bp.route("/resend-code", methods=["POST"])
@auth_required
def resend_code():
    if g.current_user.get("is_verified"):
        return jsonify({"error": "Your email is already verified."}), 409

    wait_seconds = seconds_until_resend_allowed(g.current_user)
    if wait_seconds:
        return (
            jsonify(
                {
                    "error": f"Please wait {wait_seconds} seconds before requesting another code.",
                    "retry_after": wait_seconds,
                }
            ),
            429,
        )

    code = regenerate_verification_code(g.current_user["id"])
    return jsonify(
        {
            "message": "A new verification code has been sent.",
            **_send_verification_code(g.current_user["email"], code),
        }
    )


@auth_bp.route("/change-email", methods=["POST"])
@auth_required
def change_email():
    # Correcting a mistyped signup address is the only supported change: a verified
    # email is the account's proven identity and must not be swapped for an unproven one.
    if g.current_user.get("is_verified"):
        return jsonify({"error": "Your email is already verified and cannot be changed here."}), 409

    new_email = _valid_email(json_body())
    if not new_email:
        return jsonify({"error": "Please enter a valid email address."}), 400

    existing = find_user_by_email(new_email)
    if existing and existing["id"] != g.current_user["id"]:
        return jsonify({"error": "That email is already registered."}), 409

    code = regenerate_verification_code(g.current_user["id"], new_email=new_email)
    updated_user = find_user_by_id(g.current_user["id"])

    return jsonify(
        {
            "user": serialize_user(updated_user),
            **_send_verification_code(new_email, code),
        }
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = json_body()
    email = str(data.get("email") or "").strip()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = verify_credentials(email, password)
    if not user:
        return jsonify({"error": "Invalid email or password."}), 401
    if not is_account_active(user):
        return jsonify({"error": INACTIVE_ACCOUNT_MESSAGE}), 403

    response = {"token": generate_token(user["id"]), **_session_payload(user)}

    if not user["is_verified"] and not seconds_until_resend_allowed(user):
        code = regenerate_verification_code(user["id"])
        response.update(_send_verification_code(email, code))

    return jsonify(response)


@auth_bp.route("/me", methods=["GET"])
@auth_required
def me():
    return jsonify(_session_payload(g.current_user))
