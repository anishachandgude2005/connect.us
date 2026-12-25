from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required, family_required
from config.constants import ROLE_ADMIN, ROLES
from config.pagination import parse_list_params
from config.validation import json_body, one_of, optional_text, required_text
from models.family_model import (
    ALREADY_IN_FAMILY,
    EMAIL_NOT_VERIFIED,
    FAMILY_NOT_FOUND,
    create_family,
    get_family_by_id,
    get_family_members,
    join_family_by_code,
    list_family_members,
    remove_family_member,
    serialize_family,
    update_family_details,
    update_family_member,
)

family_bp = Blueprint("family", __name__, url_prefix="/api/family")

MEMBER_SORT_COLUMNS = {"full_name": "full_name", "role": "role"}

JOIN_FAILURE_RESPONSE = {
    FAMILY_NOT_FOUND: ("No family matches that invite code. Check it and try again.", 404),
    EMAIL_NOT_VERIFIED: ("Verify your email before joining a family.", 403),
    ALREADY_IN_FAMILY: ("You already belong to a family.", 409),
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

    include_invite_code = g.current_user.get("role") == ROLE_ADMIN
    return jsonify(
        {
            "family": serialize_family(get_family_by_id(family_id), include_invite_code=include_invite_code),
            "members": get_family_members(family_id),
        }
    )


@family_bp.route("/members", methods=["GET"])
@family_required
def list_members_route():
    list_params = parse_list_params(request.args, MEMBER_SORT_COLUMNS, "full_name")
    role = request.args.get("role") or None
    if role:
        one_of(role, ROLES, "Role")

    members, pagination = list_family_members(g.current_user["family_id"], list_params, role)
    return jsonify({"members": members, "pagination": pagination})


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
    if result == "not_found":
        return jsonify({"error": "Family member not found."}), 404
    if result == "last_admin":
        return jsonify({"error": "A family must have at least one Admin."}), 409
    return jsonify({"message": "Member removed from the family."})
