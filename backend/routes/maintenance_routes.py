from datetime import datetime
from decimal import Decimal, InvalidOperation
import re

from flask import Blueprint, g, jsonify, request

from config.auth_utils import admin_required, auth_required
from config.db import INTEGRITY_ERRORS, is_unique_constraint_error
from models.maintenance_model import (
    complete_maintenance_record,
    create_maintenance_record,
    list_maintenance_records,
    update_maintenance_record,
)

maintenance_bp = Blueprint("maintenance", __name__, url_prefix="/api")

VALID_MAINTENANCE_TYPES = {"Scheduled", "Repair", "Additional Service"}


def _validate_date(value, field_name):
    if not value:
        return f"{field_name} is required."
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return f"{field_name} must be in YYYY-MM-DD format."
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except (TypeError, ValueError):
        return f"{field_name} must be in YYYY-MM-DD format."
    return None


def _validate_cost(value):
    if value in (None, ""):
        return None
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, ValueError):
        return "Cost must be a valid number."
    if not amount.is_finite() or amount < 0:
        return "Cost must be a non-negative number."
    if amount > Decimal("99999999.99"):
        return "Cost must fit DECIMAL(10, 2)."
    try:
        normalized_amount = amount.quantize(Decimal("0.01"))
    except InvalidOperation:
        return "Cost must fit DECIMAL(10, 2)."
    if amount != normalized_amount:
        return "Cost must fit DECIMAL(10, 2)."
    return None


def _normalize_cost(data):
    if "cost" in data:
        if data["cost"] in (None, ""):
            data["cost"] = None
        else:
            data["cost"] = Decimal(str(data["cost"])).quantize(Decimal("0.01"))


def _request_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None
    return data


def _validate_record_payload(data, is_create):
    if is_create or "maintenance_date" in data:
        error = _validate_date(data.get("maintenance_date"), "Maintenance date")
        if error:
            return error

    maintenance_type = data.get("maintenance_type", "Scheduled")
    if maintenance_type not in VALID_MAINTENANCE_TYPES:
        return "Invalid maintenance type."

    for field in ("service_provider", "notes"):
        if field in data and data[field] is not None and not isinstance(data[field], str):
            return f"{field.replace('_', ' ').title()} must be text."
    if len(data.get("service_provider") or "") > 160:
        return "Service provider must be 160 characters or fewer."

    error = _validate_cost(data.get("cost"))
    if error:
        return error

    completion_date = data.get("completion_date")
    if completion_date:
        error = _validate_date(completion_date, "Completion date")
        if error:
            return error
    return None


@maintenance_bp.route("/appliances/<int:appliance_id>/maintenance", methods=["GET"])
@auth_required
def get_appliance_maintenance(appliance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    records = list_maintenance_records(family_id, appliance_id)
    if records is None:
        return jsonify({"error": "Appliance not found."}), 404
    return jsonify({"maintenance_records": records})


@maintenance_bp.route(
    "/appliances/<int:appliance_id>/maintenance", methods=["POST"]
)
@admin_required
def add_appliance_maintenance(appliance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = _request_body()
    if data is None:
        return jsonify({"error": "A JSON object is required."}), 400
    error = _validate_record_payload(data, is_create=True)
    if error:
        return jsonify({"error": error}), 400
    if data.get("status", "Scheduled") != "Scheduled":
        return jsonify(
            {"error": "New records must be Scheduled; use the completion endpoint to finish service."}
        ), 400
    _normalize_cost(data)

    try:
        record = create_maintenance_record(
            family_id, appliance_id, g.current_user["id"], data, source="manual"
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 409
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance record or task already exists."}
            ),
            409,
        )
    if not record:
        return jsonify({"error": "Appliance not found."}), 404
    return jsonify({"maintenance_record": record}), 201


@maintenance_bp.route(
    "/maintenance/<int:maintenance_id>", methods=["PUT"]
)
@admin_required
def edit_maintenance(maintenance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = _request_body()
    if data is None:
        return jsonify({"error": "A JSON object is required."}), 400
    error = _validate_record_payload(data, is_create=False)
    if error:
        return jsonify({"error": error}), 400
    _normalize_cost(data)

    try:
        record = update_maintenance_record(family_id, maintenance_id, data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 409
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance record or task already exists."}
            ),
            409,
        )
    if not record:
        return jsonify({"error": "Maintenance record not found."}), 404
    return jsonify({"maintenance_record": record})


@maintenance_bp.route(
    "/maintenance/<int:maintenance_id>/complete", methods=["PATCH"]
)
@admin_required
def finish_maintenance(maintenance_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = _request_body()
    if data is None:
        return jsonify({"error": "A JSON object is required."}), 400
    completion_date = data.get("completion_date")
    if completion_date:
        error = _validate_date(completion_date, "Completion date")
        if error:
            return jsonify({"error": error}), 400
    error = _validate_cost(data.get("cost"))
    if error:
        return jsonify({"error": error}), 400
    for field in ("service_provider", "notes"):
        if data.get(field) is not None and not isinstance(data[field], str):
            return jsonify(
                {"error": f"{field.replace('_', ' ').title()} must be text."}
            ), 400
    if len(data.get("service_provider") or "") > 160:
        return jsonify({"error": "Service provider must be 160 characters or fewer."}), 400
    _normalize_cost(data)

    try:
        record = complete_maintenance_record(
            family_id, maintenance_id, g.current_user["id"], data
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 409
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        return (
            jsonify(
                {"error": "A matching maintenance record or task already exists."}
            ),
            409,
        )
    if not record:
        return jsonify({"error": "Maintenance record not found."}), 404
    return jsonify({"maintenance_record": record})
