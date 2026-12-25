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
from config.constants import ACCOUNT_STATUS_INVITED, EMAIL_MAX_LENGTH, ROLE_ADMIN, VERIFICATION_CODE_TTL_MINUTES
from config.mailer import send_email
from config.validation import json_body, required_text
from models.user_model import (
    complete_account_setup,
    create_user,
    find_user_by_email,
    find_user_by_id,
    find_user_by_setup_token,
    regenerate_verification_code,
    seconds_until_resend_allowed,
    serialize_user,
    verify_credentials,
    verify_user_code,
)
from models.family_model import get_family_by_id, serialize_family

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

CODE_FORMAT_MESSAGE = "Enter the 6-digit verification code."
EMAIL_ALREADY_VERIFIED_MESSAGE = "Your email is already verified."
SETUP_LINK_INVALID_MESSAGE = (
    "This link has expired or has already been used. Ask your family admin to send you a new one."
)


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


def _verification_code(data):
    """The submitted code, or '' when it is not 6 digits."""
    code = str(data.get("code") or "").strip()
    return code if len(code) == 6 and code.isdigit() else ""


def _resend_cooldown_response(user):
    """A 429 response while the user must still wait before another code is sent, else None."""
    wait_seconds = seconds_until_resend_allowed(user)
    if not wait_seconds:
        return None
    return (
        jsonify(
            {
                "error": f"Please wait {wait_seconds} seconds before requesting another code.",
                "retry_after": wait_seconds,
            }
        ),
        429,
    )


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

    existing = find_user_by_email(email)
    if existing and existing["account_status"] == ACCOUNT_STATUS_INVITED:
        return (
            jsonify(
                {
                    "error": "You've already been added to a family. Set your password from the link in your "
                    "invitation email, or ask your family admin to send a new one."
                }
            ),
            409,
        )
    if existing:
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
    code = _verification_code(json_body())
    if not code:
        return jsonify({"error": CODE_FORMAT_MESSAGE}), 400

    ok, err = verify_user_code(g.current_user["id"], code)
    if not ok:
        return jsonify({"error": err}), 400

    updated_user = find_user_by_id(g.current_user["id"])
    return jsonify({"message": "Email verified successfully.", **_session_payload(updated_user)})


@auth_bp.route("/resend-code", methods=["POST"])
@auth_required
def resend_code():
    if g.current_user.get("is_verified"):
        return jsonify({"error": EMAIL_ALREADY_VERIFIED_MESSAGE}), 409

    cooldown_response = _resend_cooldown_response(g.current_user)
    if cooldown_response:
        return cooldown_response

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


def _setup_token(data):
    return str(data.get("token") or "").strip()


# A set-password link has two steps: the code emailed with it verifies the address, then the person picks a password.
# Every step is a POST that carries the link's token, which keeps it out of server logs.


@auth_bp.route("/account-setup/details", methods=["POST"])
def account_setup_details():
    """Who a set-password link is for, so the page can greet them, and which step they are on."""
    user = find_user_by_setup_token(_setup_token(json_body()))
    if not user:
        return jsonify({"error": SETUP_LINK_INVALID_MESSAGE}), 404

    family = get_family_by_id(user["family_id"])
    return jsonify(
        {
            "full_name": user["full_name"],
            "email": user["email"],
            "family_name": family["name"] if family else "",
            "email_verified": bool(user["is_verified"]),
        }
    )


@auth_bp.route("/account-setup/verify-email", methods=["POST"])
def account_setup_verify_email():
    data = json_body()
    user = find_user_by_setup_token(_setup_token(data))
    if not user:
        return jsonify({"error": SETUP_LINK_INVALID_MESSAGE}), 404

    code = _verification_code(data)
    if not code:
        return jsonify({"error": CODE_FORMAT_MESSAGE}), 400
    ok, err = verify_user_code(user["id"], code)
    if not ok:
        return jsonify({"error": err}), 400
    return jsonify({"message": "Email verified successfully.", "email_verified": True})


@auth_bp.route("/account-setup/resend-code", methods=["POST"])
def account_setup_resend_code():
    user = find_user_by_setup_token(_setup_token(json_body()))
    if not user:
        return jsonify({"error": SETUP_LINK_INVALID_MESSAGE}), 404
    if user["is_verified"]:
        return jsonify({"error": EMAIL_ALREADY_VERIFIED_MESSAGE}), 409

    cooldown_response = _resend_cooldown_response(user)
    if cooldown_response:
        return cooldown_response

    code = regenerate_verification_code(user["id"])
    return jsonify(
        {"message": "A new verification code has been sent.", **_send_verification_code(user["email"], code)}
    )


@auth_bp.route("/account-setup", methods=["POST"])
def account_setup():
    """Sets the password of an account a family admin added, then signs the person in."""
    data = json_body()
    user = find_user_by_setup_token(_setup_token(data))
    if not user:
        return jsonify({"error": SETUP_LINK_INVALID_MESSAGE}), 404
    if not user["is_verified"]:
        return jsonify({"error": "Verify your email with the code we sent you before setting a password."}), 403

    password = data.get("password") or ""
    valid, message = validate_password(password)
    if not valid:
        return jsonify({"error": message}), 400
    if password != (data.get("confirm_password") or ""):
        return jsonify({"error": "Passwords do not match."}), 400

    updated_user = complete_account_setup(user["id"], password)
    return jsonify({"token": generate_token(updated_user["id"]), **_session_payload(updated_user)})


@auth_bp.route("/me", methods=["GET"])
@auth_required
def me():
    return jsonify(_session_payload(g.current_user))
