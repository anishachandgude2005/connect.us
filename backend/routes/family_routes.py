from flask import Blueprint, request, jsonify, g
from config.auth_utils import auth_required, validate_email
from models.family_model import (
    add_family_member,
    create_family,
    create_invitations,
    get_family_by_id,
    get_family_invitations,
    get_family_members,
    join_family_by_code,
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
    invitations = get_family_invitations(family_id)
    return jsonify(
        {
            "family": serialize_family(family),
            "members": members,
            "invitations": invitations,
        }
    )


@family_bp.route("/create", methods=["POST"])
@auth_required
def create_family_route():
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
@auth_required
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

    family = join_family_by_code(
        user_id=g.current_user["id"],
        invite_code=invite_code,
        relation=relation,
    )
    if not family:
        return jsonify({"error": "No family found with that invitation code."}), 404

    return jsonify({"family": serialize_family(family)})


@family_bp.route("/members", methods=["POST"])
@auth_required
def add_member_route():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip()

    if not full_name:
        return jsonify({"error": "Member name is required."}), 400
    if not validate_email(email):
        return jsonify({"error": "Valid member email is required."}), 400

    member, err = add_family_member(
        family_id=family_id,
        full_name=full_name,
        email=email,
        role=data.get("role") or "Member",
        relation=data.get("relation") or "",
        phone=data.get("phone") or "",
        date_of_birth=data.get("date_of_birth") or None,
    )
    if err:
        return jsonify({"error": err}), 409

    return jsonify({"member": member}), 201


@family_bp.route("/members/<int:member_id>", methods=["PUT"])
@auth_required
def update_member_route(member_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    updated = update_family_member(family_id, member_id, data)
    if not updated:
        return jsonify({"error": "Family member not found."}), 404

    return jsonify({"member": updated})


@family_bp.route("/invite", methods=["POST"])
@auth_required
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
