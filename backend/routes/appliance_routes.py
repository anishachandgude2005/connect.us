from datetime import datetime
from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required
from config.db import INTEGRITY_ERRORS, is_unique_constraint_error
from models.appliance_model import (
    create_appliance,
    delete_appliance,
    list_appliances,
    update_appliance,
)

appliances_bp = Blueprint("appliances", __name__, url_prefix="/api/appliances")

DATE_FIELDS = (
    "purchase_date",
    "warranty_end_date",
    "amc_end_date",
    "next_service_date",
)


def _validate_appliance_payload(data, is_create=True):
    if is_create or "name" in data:
        if not (data.get("name") or "").strip():
            return "Appliance name is required."

    for field in DATE_FIELDS:
        val = (data.get(field) or "").strip()
        if val:
            try:
                datetime.strptime(val, "%Y-%m-%d")
            except ValueError:
                return f"{field.replace('_', ' ').title()} must be in YYYY-MM-DD format."

    if "service_interval_days" in data and data.get("service_interval_days") not in (
        None,
        "",
    ):
        try:
            interval = int(data["service_interval_days"])
            if interval <= 0:
                return "Service interval days must be a positive number."
        except (TypeError, ValueError):
            return "Service interval days must be a valid number."

    return None


@appliances_bp.route("", methods=["GET"])
@auth_required
def get_appliances():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"appliances": []})

    try:
        appliances = list_appliances(family_id)
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance schedule or task already exists."}
            ),
            409,
        )
    return jsonify({"appliances": appliances})


@appliances_bp.route("", methods=["POST"])
@admin_required
def add_appliance():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    err = _validate_appliance_payload(data, is_create=True)
    if err:
        return jsonify({"error": err}), 400

    try:
        appliance = create_appliance(family_id, g.current_user["id"], data)
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance schedule or task already exists."}
            ),
            409,
        )
    return jsonify({"appliance": appliance}), 201


@appliances_bp.route("/<int:appliance_id>", methods=["PUT"])
@admin_required
def edit_appliance(appliance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    err = _validate_appliance_payload(data, is_create=False)
    if err:
        return jsonify({"error": err}), 400

    try:
        appliance = update_appliance(
            family_id, appliance_id, g.current_user["id"], data
        )
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance schedule or task already exists."}
            ),
            409,
        )
    if not appliance:
        return jsonify({"error": "Appliance not found."}), 404
    return jsonify({"appliance": appliance})


@appliances_bp.route("/<int:appliance_id>", methods=["DELETE"])
@admin_required
def remove_appliance(appliance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    try:
        deleted = delete_appliance(family_id, appliance_id)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 409
    if not deleted:
        return jsonify({"error": "Appliance not found."}), 404
    return jsonify({"message": "Appliance deleted."})
