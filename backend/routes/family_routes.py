from flask import Blueprint, request, jsonify, g
from config.auth_utils import (
    EXPOSE_DEV_VERIFICATION_CODE,
    admin_required,
    auth_required,
    family_required,
    validate_email,
)
from config.constants import (
    ACCOUNT_SETUP_PATH,
    ACCOUNT_SETUP_TTL_DAYS,
    ACCOUNT_STATUS_INVITED,
    EMAIL_MAX_LENGTH,
    ROLE_ADMIN,
    ROLE_MEMBER,
    ROLES,
    VERIFICATION_CODE_TTL_MINUTES,
)
from config.db import is_unique_constraint_error
from config.mailer import app_link, send_email
from config.pagination import parse_list_params
from config.validation import ValidationError, json_body, one_of, optional_text, required_text
from models.family_model import (
    ALREADY_IN_FAMILY,
    EMAIL_NOT_VERIFIED,
    FAMILY_NOT_FOUND,
    INVITE_CANCELLED,
    INVITED_HAS_TASKS,
    LAST_ADMIN,
    MEMBER_NOT_FOUND,
    can_delete_family,
    create_family,
    delete_family,
    get_family_by_id,
    get_family_members,
    join_family_by_code,
    list_family_members,
    remove_family_member,
    serialize_family,
    update_family_details,
    update_family_member,
)
from models.user_model import (
    create_invited_user,
    find_user_by_email,
    find_user_by_id,
    regenerate_verification_code,
    renew_setup_token,
    serialize_user,
)

family_bp = Blueprint("family", __name__, url_prefix="/api/family")

MEMBER_SORT_COLUMNS = {"full_name": "full_name", "role": "role"}

EMAIL_TAKEN_MESSAGE = (
    "An account with this email already exists. If they haven't joined a family yet, share your invite code instead."
)

JOIN_FAILURE_RESPONSE = {
    FAMILY_NOT_FOUND: ("No family matches that invite code. Check it and try again.", 404),
    EMAIL_NOT_VERIFIED: ("Verify your email before joining a family.", 403),
    ALREADY_IN_FAMILY: ("You already belong to a family.", 409),
}


def _send_setup_email(member, token, code=None):
    """Emails a new member their account details, their verification code (until they have used one) and their
    set-password link. Without SMTP the mailer prints it to the server console.

    Returns the response fields: whether the email went out, and in local development the link's path, so it can be
    opened without an inbox.
    """
    family = get_family_by_id(member["family_id"])
    added_by = g.current_user["full_name"]
    path = f"{ACCOUNT_SETUP_PATH}?token={token}"
    link = app_link(path)
    details = [
        f"  Name: {member['full_name']}",
        f"  Email: {member['email']}",
        f"  Family: {family['name']}",
        f"  Role: {member['role']}",
    ]
    if member.get("relation"):
        details.append(f"  Relation: {member['relation']}")
    steps = []
    if code:
        steps.append(
            f"Verify your email with this code: {code}\n"
            f"   It works for {VERIFICATION_CODE_TTL_MINUTES} minutes; the page can send you a new one."
        )
    steps.append(f"Set your password: {link}" if link else f"Ask {added_by} for your set-password link.")
    numbered_steps = "\n".join(f"{number}. {step}" for number, step in enumerate(steps, start=1))
    sent = send_email(
        member["email"],
        f"{added_by} added you to {family['name']} on Connect.us",
        f"Hi {member['full_name'].split(' ')[0]},\n\n"
        f"{added_by} added you to the {family['name']} family on Connect.us, where your family keeps its tasks, "
        "documents and plans together.\n\n"
        "Your account\n" + "\n".join(details) + "\n\n"
        f"{numbered_steps}\n\n"
        f"The link works for {ACCOUNT_SETUP_TTL_DAYS} days. If you weren't expecting this, you can ignore this email.",
    )
    fields = {"email_sent": sent}
    if EXPOSE_DEV_VERIFICATION_CODE:
        fields["dev_setup_path"] = path
    return fields


REMOVE_FAILURE_RESPONSE = {
    MEMBER_NOT_FOUND: ("Family member not found.", 404),
    LAST_ADMIN: ("A family must have at least one Admin.", 409),
    INVITED_HAS_TASKS: (
        "They still have tasks assigned. Reassign those tasks first; renewal tasks follow their document's owner.",
        409,
    ),
}


def _family_details(data):
    return {
        "name": required_text(data, "name", "Family name", 120),
        "description": optional_text(data, "description", "Description", 255),
        "city": optional_text(data, "city", "City", 100),
    }


@family_bp.route("", methods=["GET"])
@auth_required
def get_family_overview():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"family": None, "members": []})

    family = get_family_by_id(family_id)
    include_invite_code = g.current_user.get("role") == ROLE_ADMIN
    family_payload = serialize_family(family, include_invite_code=include_invite_code)
    if family_payload:
        family_payload["can_delete"] = can_delete_family(g.current_user, family)
    return jsonify({"family": family_payload, "members": get_family_members(family_id)})


@family_bp.route("/members", methods=["GET"])
@family_required
def list_members_route():
    list_params = parse_list_params(request.args, MEMBER_SORT_COLUMNS, "full_name")
    role = request.args.get("role") or None
    if role:
        one_of(role, ROLES, "Role")

    members, pagination = list_family_members(g.current_user["family_id"], list_params, role)
    return jsonify({"members": members, "pagination": pagination})


@family_bp.route("/members", methods=["POST"])
@admin_required
def add_member_route():
    data = json_body()
    full_name = required_text(data, "full_name", "Full name", 120)
    email = required_text(data, "email", "Email", EMAIL_MAX_LENGTH)
    if not validate_email(email):
        raise ValidationError("Please enter a valid email address.")
    role = one_of(data.get("role") or ROLE_MEMBER, ROLES, "Role")
    relation = optional_text(data, "relation", "Relation", 60)

    if find_user_by_email(email):
        return jsonify({"error": EMAIL_TAKEN_MESSAGE}), 409
    try:
        member, token, code = create_invited_user(full_name, email, g.current_user["family_id"], role, relation)
    except Exception as error:
        # Two admins adding the same address at once: the second insert hits the unique email.
        if is_unique_constraint_error(error):
            return jsonify({"error": EMAIL_TAKEN_MESSAGE}), 409
        raise

    return jsonify({"member": serialize_user(member), **_send_setup_email(member, token, code)}), 201


@family_bp.route("/members/<int:member_id>/invite", methods=["POST"])
@admin_required
def resend_invite_route(member_id):
    member = find_user_by_id(member_id)
    if not member or member["family_id"] != g.current_user["family_id"]:
        return jsonify({"error": "Family member not found."}), 404
    if member["account_status"] != ACCOUNT_STATUS_INVITED:
        return jsonify({"error": f"{member['full_name']} has already set up their account."}), 409

    token = renew_setup_token(member_id)
    # Someone who already verified their email only needs the new link.
    code = None if member["is_verified"] else regenerate_verification_code(member_id)
    return jsonify({"member": serialize_user(member), **_send_setup_email(member, token, code)})


@family_bp.route("/create", methods=["POST"])
@auth_required
def create_family_route():
    if g.current_user.get("family_id"):
        return jsonify({"error": "You already belong to a family."}), 409

    details = _family_details(json_body())
    family = create_family(created_by=g.current_user["id"], **details)
    return jsonify({"family": serialize_family(family)}), 201


@family_bp.route("", methods=["PUT"])
@admin_required
def update_family_route():
    family = update_family_details(family_id=g.current_user["family_id"], **_family_details(json_body()))
    return jsonify({"family": serialize_family(family)})


@family_bp.route("", methods=["DELETE"])
@family_required
def delete_family_route():
    family = get_family_by_id(g.current_user["family_id"])
    if not can_delete_family(g.current_user, family):
        return jsonify({"error": "Only the person who created this family or one of its admins can delete it."}), 403
    # Typed back by the person deleting, so a stray request can't wipe a family.
    confirm_name = str(json_body().get("confirm_name") or "").strip()
    if confirm_name.casefold() != family["name"].strip().casefold():
        raise ValidationError("Type the family's name exactly as it appears to confirm.")

    delete_family(family["id"])
    return jsonify({"message": "Family workspace deleted."})


@family_bp.route("/join", methods=["POST"])
@auth_required
def join_family_route():
    data = json_body()
    invite_code = required_text(data, "invite_code", "Invite code", 20)
    relation = optional_text(data, "relation", "Relation", 60)

    outcome, family = join_family_by_code(
        user_id=g.current_user["id"],
        invite_code=invite_code,
        relation=relation,
    )
    if outcome in JOIN_FAILURE_RESPONSE:
        message, status = JOIN_FAILURE_RESPONSE[outcome]
        return jsonify({"error": message}), status

    return jsonify({"family": serialize_family(family, include_invite_code=False)})


@family_bp.route("/members/<int:member_id>", methods=["PUT"])
@admin_required
def update_member_route(member_id):
    data = json_body()
    role = one_of(data.get("role"), ROLES, "Role")
    relation = optional_text(data, "relation", "Relation", 60)
    if member_id == g.current_user["id"] and role != g.current_user.get("role"):
        return jsonify({"error": "You cannot change your own role."}), 403

    updated = update_family_member(g.current_user["family_id"], member_id, role, relation)
    if not updated:
        return jsonify({"error": "Family member not found."}), 404

    return jsonify({"member": updated})


@family_bp.route("/members/<int:member_id>", methods=["DELETE"])
@admin_required
def remove_member_route(member_id):
    if member_id == g.current_user["id"]:
        return jsonify({"error": "You cannot remove your own family membership."}), 409

    result = remove_family_member(g.current_user["family_id"], member_id)
    if result in REMOVE_FAILURE_RESPONSE:
        message, status = REMOVE_FAILURE_RESPONSE[result]
        return jsonify({"error": message}), status
    if result == INVITE_CANCELLED:
        return jsonify({"message": "Invitation cancelled."})
    return jsonify({"message": "Member removed from the family."})
