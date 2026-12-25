from flask import Blueprint, g, jsonify, request

from config.auth_utils import admin_required, family_required
from config.constants import APPLIANCE_SERVICE_DUE, COVER_STATUSES, NOTES_MAX_LENGTH
from config.pagination import parse_list_params
from config.validation import (
    ValidationError,
    check_date_order,
    json_body,
    one_of,
    optional_date,
    optional_text,
    required_text,
)
from models.appliance_model import (
    create_appliance,
    delete_appliance,
    get_appliance,
    list_appliances,
    update_appliance,
)

appliances_bp = Blueprint("appliances", __name__, url_prefix="/api/appliances")

# Undated rows sort after every dated one.
SORTABLE_COLUMNS = {
    "name": "a.name",
    "purchase_date": "CASE WHEN a.purchase_date IS NULL THEN 1 ELSE 0 END, a.purchase_date",
    "warranty_end_date": "CASE WHEN a.warranty_end_date IS NULL THEN 1 ELSE 0 END, a.warranty_end_date",
    "created_at": "a.created_at",
}
COVER_FILTERS = ("warranty_status", "amc_status")


def _appliance_not_found():
    return jsonify({"error": "Appliance not found."}), 404


def _appliance_details(data):
    purchase_date = optional_date(data, "purchase_date", "Purchase date", allow_future=False)
    warranty_end_date = optional_date(data, "warranty_end_date", "Warranty end date")
    amc_start_date = optional_date(data, "amc_start_date", "AMC start date")
    amc_end_date = optional_date(data, "amc_end_date", "AMC end date")
    check_date_order(purchase_date, warranty_end_date, "Warranty end date must be after the purchase date.")
    check_date_order(amc_start_date, amc_end_date, "AMC end date must be after the AMC start date.")
    # AMC status comes from the end date, so a start date alone would show as no AMC.
    if amc_start_date and not amc_end_date:
        raise ValidationError("Enter the AMC end date as well.")
    return {
        "name": required_text(data, "name", "Appliance name", 200),
        "brand_model": optional_text(data, "brand_model", "Brand and model", 150),
        "serial_number": optional_text(data, "serial_number", "Serial number", 100),
        "purchase_date": purchase_date,
        "warranty_end_date": warranty_end_date,
        "amc_start_date": amc_start_date,
        "amc_end_date": amc_end_date,
        "notes": optional_text(data, "notes", "Notes", NOTES_MAX_LENGTH),
    }


@appliances_bp.route("", methods=["GET"])
@family_required
def get_appliances():
    list_params = parse_list_params(request.args, SORTABLE_COLUMNS, "name", tiebreaker="a.id")
    cover_filters = {}
    for name in COVER_FILTERS:
        value = request.args.get(name) or None
        cover_filters[name] = value and one_of(value, COVER_STATUSES, name)

    service = request.args.get("service") or None
    if service:
        one_of(service, (APPLIANCE_SERVICE_DUE,), "service")

    appliances, pagination, summary = list_appliances(
        g.current_user["family_id"], list_params, **cover_filters, service_due=service == APPLIANCE_SERVICE_DUE
    )
    return jsonify({"appliances": appliances, "pagination": pagination, "summary": summary})


@appliances_bp.route("/<int:appliance_id>", methods=["GET"])
@family_required
def get_appliance_details(appliance_id):
    appliance = get_appliance(g.current_user["family_id"], appliance_id)
    if not appliance:
        return _appliance_not_found()
    return jsonify({"appliance": appliance})


@appliances_bp.route("", methods=["POST"])
@admin_required
def add_appliance():
    appliance = create_appliance(g.current_user["family_id"], g.current_user["id"], _appliance_details(json_body()))
    return jsonify({"appliance": appliance}), 201


@appliances_bp.route("/<int:appliance_id>", methods=["PUT"])
@admin_required
def edit_appliance(appliance_id):
    appliance = update_appliance(g.current_user["family_id"], appliance_id, _appliance_details(json_body()))
    if not appliance:
        return _appliance_not_found()
    return jsonify({"appliance": appliance})


@appliances_bp.route("/<int:appliance_id>", methods=["DELETE"])
@admin_required
def remove_appliance(appliance_id):
    """Takes the appliance's maintenance history with it; the page confirms that first."""
    deleted_records = delete_appliance(g.current_user["family_id"], appliance_id)
    if deleted_records is None:
        return _appliance_not_found()
    return jsonify({"message": "Appliance deleted.", "deleted_maintenance_count": deleted_records})
