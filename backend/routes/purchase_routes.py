from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required
from models.purchase_model import (
    create_purchase_request,
    delete_purchase_request,
    list_purchase_requests,
    update_purchase_request,
    update_purchase_status,
)

purchases_bp = Blueprint("purchases", __name__, url_prefix="/api/purchases")


@purchases_bp.route("", methods=["GET"])
@auth_required
def get_purchases():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"purchases": []})
    status_filter = request.args.get("status")
    items = list_purchase_requests(family_id, status_filter=status_filter)
    return jsonify({"purchases": items})


@purchases_bp.route("", methods=["POST"])
@auth_required
def add_purchase():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    if not (data.get("item_name") or "").strip():
        return jsonify({"error": "Item name is required."}), 400

    item = create_purchase_request(family_id, g.current_user, data)
    return jsonify({"purchase": item}), 201


@purchases_bp.route("/<int:item_id>", methods=["PUT"])
@auth_required
def edit_purchase(item_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    requester_id = (
        None
        if g.current_user.get("role") == "Family admin"
        else g.current_user["id"]
    )
    item = update_purchase_request(
        family_id, item_id, data, requester_id=requester_id
    )
    if not item:
        return jsonify({"error": "Purchase request not found."}), 404
    return jsonify({"purchase": item})


@purchases_bp.route("/<int:item_id>/status", methods=["PATCH"])
@admin_required
def change_purchase_status(item_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    item, err = update_purchase_status(
        family_id, item_id, g.current_user["full_name"], data
    )
    if err:
        code = 404 if "not found" in err.lower() else 400
        return jsonify({"error": err}), code
    return jsonify({"purchase": item})


@purchases_bp.route("/<int:item_id>", methods=["DELETE"])
@auth_required
def remove_purchase(item_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    requester_id = (
        None
        if g.current_user.get("role") == "Family admin"
        else g.current_user["id"]
    )
    if not delete_purchase_request(
        family_id, item_id, requester_id=requester_id
    ):
        return jsonify({"error": "Purchase request not found."}), 404
    return jsonify({"message": "Purchase request deleted."})
