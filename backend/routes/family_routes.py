from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required, validate_email
from models.family_model import (
    create_family,
    create_invitations,
    get_family_by_id,
    get_family_invitations,
    get_family_members,
    join_family_by_code,
    remove_family_member,
    serialize_family,
    update_family_details,
    update_family_member,
)

family_bp = Blueprint("family", __name__, url_prefix="/api/family")


@family_bp.route("", methods=["GET"])
@auth_required
def get_family_overview():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"family": None, "members": [], "invitations": []})

    family = get_family_by_id(family_id)
    members = get_family_members(family_id)
    invitations = (
        get_family_invitations(family_id)
        if g.current_user.get("role") == "Family admin"
        else []
    )
    include_invite_code = g.current_user.get("role") == "Family admin"
    return jsonify(
        {
            "family": serialize_family(
                family, include_invite_code=include_invite_code
            ),
            "members": members,
            "invitations": invitations,
        }
    )


@family_bp.route("/create", methods=["POST"])
@auth_required
def create_family_route():
    if g.current_user.get("family_id"):
        return jsonify({"error": "You already belong to a family."}), 409

    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    description = data.get("description") or ""
    city = data.get("city") or ""

    if not name:
        return jsonify({"error": "Family name is required."}), 400

    family = create_family(
        name=name,
        created_by=g.current_user["id"],
        description=description,
        city=city,
    )
    return jsonify({"family": serialize_family(family)}), 201


@family_bp.route("", methods=["PUT"])
@admin_required
def update_family_route():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "You are not part of a family yet."}), 400

    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Family name cannot be empty."}), 400

    family = update_family_details(
        family_id=family_id,
        name=name,
        description=data.get("description") or "",
        city=data.get("city") or "",
    )
    return jsonify({"family": serialize_family(family)})


@family_bp.route("/join", methods=["POST"])
@auth_required
def join_family_route():
    data = request.get_json() or {}
    invite_code = (data.get("invite_code") or "").strip()
    relation = data.get("relation") or ""

    if not invite_code:
        return jsonify({"error": "Invitation code is required."}), 400
    if g.current_user.get("family_id"):
        return jsonify({"error": "You already belong to a family."}), 409

    family = join_family_by_code(
        user_id=g.current_user["id"],
        invite_code=invite_code,
        relation=relation,
    )
    if not family:
        return jsonify(
            {"error": "No matching pending invitation was found for this account."}
        ), 404

    return jsonify(
        {"family": serialize_family(family, include_invite_code=False)}
    )


@family_bp.route("/members/<int:member_id>", methods=["PUT"])
@auth_required
def update_member_route(member_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    user = g.current_user
    is_admin = user.get("role") == "Family admin"
    if not is_admin and member_id != user["id"]:
        return jsonify({"error": "You can only edit your own profile."}), 403
    if not is_admin and any(
        field in data for field in ("role", "family_id", "email")
    ):
        return jsonify({"error": "You cannot change your role or family association."}), 403
    if is_admin and "family_id" in data:
        return jsonify({"error": "Family association cannot be changed here."}), 400
    if "email" in data:
        return jsonify({"error": "Email cannot be changed here."}), 400
    if is_admin and member_id == user["id"] and "role" in data:
        return jsonify({"error": "You cannot change your own role."}), 403
    if "role" in data and data["role"] not in ("Family admin", "Member"):
        return jsonify({"error": "Role must be Family admin or Member."}), 400
    if "full_name" in data and (
        not isinstance(data["full_name"], str) or not data["full_name"].strip()
    ):
        return jsonify({"error": "Member name cannot be empty."}), 400
    for field in ("relation", "phone", "date_of_birth"):
        if field in data and data[field] is not None and not isinstance(data[field], str):
            return jsonify({"error": f"{field.replace('_', ' ').title()} must be text."}), 400

    updated = update_family_member(family_id, member_id, data)
    if not updated:
        return jsonify({"error": "Family member not found."}), 404

    return jsonify({"member": updated})


@family_bp.route("/members/<int:member_id>", methods=["DELETE"])
@admin_required
def remove_member_route(member_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400
    if member_id == g.current_user["id"]:
        return jsonify({"error": "You cannot remove your own family membership."}), 409

    result = remove_family_member(family_id, member_id)
    if result == "not_found":
        return jsonify({"error": "Family member not found."}), 404
    if result == "last_admin":
        return jsonify({"error": "A family must have at least one Admin."}), 409
    return jsonify({"message": "Member removed from the family."})


@family_bp.route("/invite", methods=["POST"])
@admin_required
def invite_members_route():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    family_name = (data.get("family_name") or "").strip()
    emails = data.get("emails") or []

    if family_name:
        current = get_family_by_id(family_id)
        if current:
            update_family_details(
                family_id,
                family_name,
                current.get("description") or "",
                current.get("city") or "",
            )

    valid_emails = [e for e in emails if validate_email(e)]
    if not valid_emails:
        return jsonify({"error": "Add at least one valid email address."}), 400

    added = create_invitations(family_id, valid_emails, g.current_user["id"])
    invitations = get_family_invitations(family_id)
    family = get_family_by_id(family_id)
    return jsonify(
        {
            "invited": added,
            "invitations": invitations,
            "family": serialize_family(family),
        }
    )
