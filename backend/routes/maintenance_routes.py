from flask import Blueprint, g, jsonify, request

from config.auth_utils import admin_required, family_required
from config.constants import (
    MAINTENANCE_DISPLAY_STATUSES,
    MAINTENANCE_STATUS_COMPLETED,
    MAINTENANCE_STATUS_SCHEDULED,
    MAINTENANCE_TYPES,
    NOTES_MAX_LENGTH,
)
from config.pagination import parse_list_params
from config.validation import (
    json_body,
    one_of,
    optional_date,
    optional_money,
    optional_phone,
    optional_text,
    required_date,
    required_text,
)
from models.maintenance_model import (
    RECORD_CANCELLED,
    RECORD_NOT_FOUND,
    RECORD_NOT_SCHEDULED,
    cancel_maintenance_record,
    complete_maintenance_record,
    create_maintenance_record,
    delete_maintenance_record,
    list_maintenance_records,
    update_maintenance_record,
)

maintenance_bp = Blueprint("maintenance", __name__, url_prefix="/api")

SORTABLE_COLUMNS = {"maintenance_date": "mr.maintenance_date", "created_at": "mr.created_at"}
# A new record is either planned or logged after the fact.
CREATE_STATUSES = (MAINTENANCE_STATUS_SCHEDULED, MAINTENANCE_STATUS_COMPLETED)
OUTCOME_ERRORS = {
    RECORD_NOT_FOUND: ("Maintenance record not found.", 404),
    RECORD_NOT_SCHEDULED: ("Only scheduled maintenance can be completed or cancelled.", 409),
    RECORD_CANCELLED: ("Cancelled maintenance can't be edited.", 409),
}


def _record_response(outcome, record):
    if outcome:
        message, status_code = OUTCOME_ERRORS[outcome]
        return jsonify({"error": message}), status_code
    return jsonify({"maintenance_record": record})


def _outcome_details(data):
    """What a visit actually involved; also sent when completing one."""
    return {
        "completion_date": optional_date(data, "completion_date", "Completion date", allow_future=False),
        "cost": optional_money(data, "cost", "Cost"),
        "service_provider": optional_text(data, "service_provider", "Service provider", 160),
        "contact_number": optional_phone(data, "contact_number", "Contact phone"),
        "notes": optional_text(data, "notes", "Notes", NOTES_MAX_LENGTH),
    }


def _record_details(data):
    maintenance_type = required_text(data, "maintenance_type", "Maintenance type", 30)
    return {
        "maintenance_type": one_of(maintenance_type, MAINTENANCE_TYPES, "Maintenance type"),
        "maintenance_date": required_date(data, "maintenance_date", "Maintenance date"),
        **_outcome_details(data),
    }


@maintenance_bp.route("/appliances/<int:appliance_id>/maintenance", methods=["GET"])
@family_required
def get_appliance_maintenance(appliance_id):
    list_params = parse_list_params(
        request.args, SORTABLE_COLUMNS, "maintenance_date", default_order="desc", tiebreaker="mr.id"
    )
    status = request.args.get("status") or None
    maintenance_type = request.args.get("maintenance_type") or None
    result = list_maintenance_records(
        g.current_user["family_id"],
        appliance_id,
        list_params,
        status=status and one_of(status, MAINTENANCE_DISPLAY_STATUSES, "status"),
        maintenance_type=maintenance_type and one_of(maintenance_type, MAINTENANCE_TYPES, "maintenance_type"),
    )
    if result is None:
        return jsonify({"error": "Appliance not found."}), 404
    records, pagination = result
    return jsonify({"maintenance_records": records, "pagination": pagination})


@maintenance_bp.route("/appliances/<int:appliance_id>/maintenance", methods=["POST"])
@admin_required
def add_appliance_maintenance(appliance_id):
    data = json_body()
    details = _record_details(data)
    details["status"] = one_of(data.get("status") or MAINTENANCE_STATUS_SCHEDULED, CREATE_STATUSES, "Status")
    record = create_maintenance_record(g.current_user["family_id"], appliance_id, g.current_user["id"], details)
    if not record:
        return jsonify({"error": "Appliance not found."}), 404
    return jsonify({"maintenance_record": record}), 201


@maintenance_bp.route("/maintenance/<int:maintenance_id>", methods=["PUT"])
@admin_required
def edit_maintenance(maintenance_id):
    return _record_response(*update_maintenance_record(
        g.current_user["family_id"], maintenance_id, g.current_user["id"], _record_details(json_body())
    ))


@maintenance_bp.route("/maintenance/<int:maintenance_id>/complete", methods=["PATCH"])
@admin_required
def finish_maintenance(maintenance_id):
    return _record_response(*complete_maintenance_record(
        g.current_user["family_id"], maintenance_id, g.current_user["id"], _outcome_details(json_body())
    ))


@maintenance_bp.route("/maintenance/<int:maintenance_id>/cancel", methods=["PATCH"])
@admin_required
def cancel_maintenance(maintenance_id):
    return _record_response(*cancel_maintenance_record(
        g.current_user["family_id"], maintenance_id, g.current_user["id"]
    ))


@maintenance_bp.route("/maintenance/<int:maintenance_id>", methods=["DELETE"])
@admin_required
def remove_maintenance(maintenance_id):
    if not delete_maintenance_record(g.current_user["family_id"], maintenance_id):
        return jsonify({"error": "Maintenance record not found."}), 404
    return jsonify({"message": "Maintenance record deleted."})
