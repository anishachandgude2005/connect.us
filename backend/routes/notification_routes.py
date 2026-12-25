from flask import Blueprint, g, jsonify, request

from config.auth_utils import auth_required
from config.constants import NOTIFICATION_STATUSES
from config.pagination import parse_list_params
from config.validation import one_of
from models.notification_model import (
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    unread_count,
)

notifications_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")

SORTABLE_COLUMNS = {"created_at": "created_at"}


# Notifications belong to the person, not the family, so they stay readable after leaving one.
@notifications_bp.route("", methods=["GET"])
@auth_required
def get_notifications():
    list_params = parse_list_params(request.args, SORTABLE_COLUMNS, "created_at", default_order="desc")
    status = request.args.get("status") or None
    if status:
        one_of(status, NOTIFICATION_STATUSES, "status")
    notifications, pagination = list_notifications(g.current_user["id"], list_params, status=status)
    return jsonify({"notifications": notifications, "pagination": pagination})


@notifications_bp.route("/unread-count", methods=["GET"])
@auth_required
def get_unread_count():
    return jsonify({"unread_count": unread_count(g.current_user["id"])})


@notifications_bp.route("/<int:notification_id>/read", methods=["PATCH"])
@auth_required
def read_notification(notification_id):
    notification = mark_notification_read(g.current_user["id"], notification_id)
    if not notification:
        return jsonify({"error": "Notification not found."}), 404
    return jsonify({"notification": notification})


@notifications_bp.route("/read-all", methods=["PATCH"])
@auth_required
def read_all_notifications():
    mark_all_notifications_read(g.current_user["id"])
    return jsonify({"unread_count": 0})
