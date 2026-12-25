from flask import Blueprint, g, jsonify, request

from config.auth_utils import admin_required, family_required
from config.constants import (
    NOTES_MAX_LENGTH,
    PRIORITIES,
    PRIORITY_MEDIUM,
    PURCHASE_STATUS_APPROVED,
    PURCHASE_STATUS_BOUGHT,
    PURCHASE_STATUS_REJECTED,
    PURCHASE_STATUSES,
)
from config.pagination import parse_list_params
from config.validation import (
    json_body,
    one_of,
    optional_id,
    optional_money,
    optional_text,
    optional_url,
    required_text,
)
from models.purchase_model import (
    PURCHASE_ALREADY_REVIEWED,
    PURCHASE_NOT_FOUND,
    PURCHASE_NOT_REQUESTER,
    PURCHASE_STATUS_CONFLICT,
    STATUS_TRANSITIONS,
    change_purchase_status,
    create_purchase_request,
    delete_purchase_request,
    list_purchase_requests,
    manage_denial,
    update_purchase_request,
)

purchases_bp = Blueprint("purchases", __name__, url_prefix="/api/purchases")

SORTABLE_COLUMNS = {
    "created_at": "p.created_at",
    "item_name": "p.item_name",
    # Requests without a price sort after every priced one.
    "estimated_price": "CASE WHEN p.estimated_price IS NULL THEN 1 ELSE 0 END, p.estimated_price",
}
OUTCOME_ERRORS = {
    PURCHASE_NOT_FOUND: ("Purchase request not found.", 404),
    PURCHASE_NOT_REQUESTER: ("You can only change requests you made.", 403),
    PURCHASE_ALREADY_REVIEWED: ("This request has already been reviewed, so only an admin can change it.", 403),
}
STATUS_CHANGE_VERB = {
    PURCHASE_STATUS_APPROVED: "approved",
    PURCHASE_STATUS_REJECTED: "rejected",
    PURCHASE_STATUS_BOUGHT: "marked as bought",
}


def _error_response(outcome):
    message, status_code = OUTCOME_ERRORS[outcome]
    return jsonify({"error": message}), status_code


def _with_permissions(purchase):
    return {**purchase, "can_manage": manage_denial(g.current_user, purchase) is None}


def _purchase_details(data):
    priority = optional_text(data, "priority", "Priority", 10) or PRIORITY_MEDIUM
    return {
        "item_name": required_text(data, "item_name", "Item name", 200),
        "product_url": optional_url(data, "product_url", "Product link"),
        "estimated_price": optional_money(data, "estimated_price", "Estimated price"),
        "priority": one_of(priority, PRIORITIES, "Priority"),
        "notes": optional_text(data, "notes", "Notes", NOTES_MAX_LENGTH),
    }


@purchases_bp.route("", methods=["GET"])
@family_required
def get_purchases():
    list_params = parse_list_params(
        request.args, SORTABLE_COLUMNS, "created_at", default_order="desc", tiebreaker="p.id"
    )
    status = request.args.get("status") or None
    if status:
        one_of(status, PURCHASE_STATUSES, "status")
    priority = request.args.get("priority") or None
    if priority:
        one_of(priority, PRIORITIES, "priority")

    purchases, pagination, summary = list_purchase_requests(
        g.current_user["family_id"],
        list_params,
        status=status,
        priority=priority,
        purchase_id=optional_id(request.args, "id", "Purchase request"),
    )
    return jsonify({
        "purchases": [_with_permissions(purchase) for purchase in purchases],
        "pagination": pagination,
        "summary": summary,
    })


@purchases_bp.route("", methods=["POST"])
@family_required
def add_purchase():
    """Any member may ask for something; an admin then reviews it."""
    purchase = create_purchase_request(
        g.current_user["family_id"], g.current_user["id"], _purchase_details(json_body())
    )
    return jsonify({"purchase": _with_permissions(purchase)}), 201


@purchases_bp.route("/<int:purchase_id>", methods=["PUT"])
@family_required
def edit_purchase(purchase_id):
    outcome, purchase = update_purchase_request(
        g.current_user["family_id"], purchase_id, g.current_user, _purchase_details(json_body())
    )
    if outcome:
        return _error_response(outcome)
    return jsonify({"purchase": _with_permissions(purchase)})


@purchases_bp.route("/<int:purchase_id>/status", methods=["PATCH"])
@admin_required
def update_purchase_status(purchase_id):
    status = required_text(json_body(), "status", "Status", 20)
    one_of(status, tuple(STATUS_TRANSITIONS), "Status")
    outcome, purchase = change_purchase_status(
        g.current_user["family_id"], purchase_id, g.current_user["id"], status
    )
    if outcome == PURCHASE_STATUS_CONFLICT:
        message = (
            f"This request is {purchase['status'].lower()}. "
            f"Only {STATUS_TRANSITIONS[status].lower()} requests can be {STATUS_CHANGE_VERB[status]}."
        )
        return jsonify({"error": message}), 409
    if outcome:
        return _error_response(outcome)
    return jsonify({"purchase": _with_permissions(purchase)})


@purchases_bp.route("/<int:purchase_id>", methods=["DELETE"])
@family_required
def remove_purchase(purchase_id):
    outcome = delete_purchase_request(g.current_user["family_id"], purchase_id, g.current_user)
    if outcome:
        return _error_response(outcome)
    return jsonify({"message": "Purchase request deleted."})
