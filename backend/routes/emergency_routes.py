from flask import Blueprint, g, jsonify, request

from config.auth_utils import family_required
from config.constants import BLOOD_GROUPS, EMERGENCY_STATUSES, MEDICAL_NOTES_MAX_LENGTH
from config.pagination import parse_list_params
from config.validation import json_body, one_of, optional_text, required_phone, required_text
from models.emergency_model import (
    PROFILE_REQUIRED,
    add_emergency_contact,
    delete_emergency_contact,
    get_emergency_profile,
    list_family_emergency_profiles,
    save_emergency_profile,
    update_emergency_contact,
)

emergency_bp = Blueprint("emergency", __name__, url_prefix="/api/emergency")

SORTABLE_COLUMNS = {
    "full_name": "u.full_name",
    "blood_group": "ep.blood_group",
    "updated_at": "ep.updated_at",
}


def _contact_not_found():
    return jsonify({"error": "Emergency contact not found."}), 404


def _medical_notes(data, field, label):
    return optional_text(data, field, label, MEDICAL_NOTES_MAX_LENGTH)


def _contact_details(data):
    return {
        "contact_name": required_text(data, "contact_name", "Contact name", 100),
        "contact_phone": required_phone(data, "contact_phone", "Contact phone"),
        "relationship": optional_text(data, "relationship", "Relationship", 15),
    }


@emergency_bp.route("", methods=["GET"])
@family_required
def list_profiles():
    """Every member can read the whole family's emergency details: that is what they are for."""
    list_params = parse_list_params(request.args, SORTABLE_COLUMNS, "full_name", tiebreaker="u.id")
    status = request.args.get("status") or None
    if status:
        one_of(status, EMERGENCY_STATUSES, "status")

    profiles, pagination = list_family_emergency_profiles(
        g.current_user["family_id"], list_params, status=status
    )
    return jsonify({"profiles": profiles, "pagination": pagination})


@emergency_bp.route("/me", methods=["GET"])
@family_required
def get_my_profile():
    return jsonify({"profile": get_emergency_profile(g.current_user["id"])})


@emergency_bp.route("/me", methods=["PUT"])
@family_required
def save_my_profile():
    data = json_body()
    blood_group = required_text(data, "blood_group", "Blood group", 10).upper()
    profile = save_emergency_profile(
        g.current_user["id"],
        blood_group=one_of(blood_group, BLOOD_GROUPS, "Blood group"),
        allergies=_medical_notes(data, "allergies", "Allergies"),
        medications=_medical_notes(data, "medications", "Medications"),
        medical_conditions=_medical_notes(data, "medical_conditions", "Medical conditions"),
    )
    return jsonify({"profile": profile})


@emergency_bp.route("/me/contacts", methods=["POST"])
@family_required
def add_my_contact():
    outcome, contact = add_emergency_contact(g.current_user["id"], **_contact_details(json_body()))
    if outcome == PROFILE_REQUIRED:
        return jsonify({"error": "Save your blood group before adding emergency contacts."}), 409
    return jsonify({"contact": contact}), 201


@emergency_bp.route("/me/contacts/<int:contact_id>", methods=["PUT"])
@family_required
def update_my_contact(contact_id):
    contact = update_emergency_contact(g.current_user["id"], contact_id, **_contact_details(json_body()))
    if not contact:
        return _contact_not_found()
    return jsonify({"contact": contact})


@emergency_bp.route("/me/contacts/<int:contact_id>", methods=["DELETE"])
@family_required
def delete_my_contact(contact_id):
    if not delete_emergency_contact(g.current_user["id"], contact_id):
        return _contact_not_found()
    return jsonify({"message": "Emergency contact removed."})
