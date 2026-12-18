from flask import Blueprint, request, jsonify, g
from config.auth_utils import auth_required
from models.emergency_model import (
    create_emergency_profile,
    delete_emergency_profile,
    list_emergency_profiles,
    update_emergency_profile,
)

emergency_bp = Blueprint("emergency", __name__, url_prefix="/api/emergency")


@emergency_bp.route("", methods=["GET"])
@auth_required
def get_profiles():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"profiles": []})
    profiles = list_emergency_profiles(family_id)
    return jsonify({"profiles": profiles})


@emergency_bp.route("", methods=["POST"])
@auth_required
def add_profile():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    if not (data.get("member_name") or "").strip():
        return jsonify({"error": "Member name is required."}), 400
    if not (data.get("blood_group") or "").strip():
        return jsonify({"error": "Blood group is required."}), 400
    if not (data.get("emergency_contact_name") or "").strip():
        return jsonify({"error": "Emergency contact name is required."}), 400
    if not (data.get("emergency_contact_phone") or "").strip():
        return jsonify({"error": "Emergency contact phone is required."}), 400

    profile = create_emergency_profile(family_id, data)
    return jsonify({"profile": profile}), 201


@emergency_bp.route("/<int:profile_id>", methods=["PUT"])
@auth_required
def edit_profile(profile_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    profile = update_emergency_profile(family_id, profile_id, data)
    if not profile:
        return jsonify({"error": "Emergency profile not found."}), 404
    return jsonify({"profile": profile})


@emergency_bp.route("/<int:profile_id>", methods=["DELETE"])
@auth_required
def remove_profile(profile_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    deleted = delete_emergency_profile(family_id, profile_id)
    if not deleted:
        return jsonify({"error": "Emergency profile not found."}), 404
    return jsonify({"message": "Emergency profile deleted."})
