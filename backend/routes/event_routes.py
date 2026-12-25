from datetime import datetime
from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required
from models.event_model import (
    VALID_EVENT_TYPES,
    create_event,
    delete_event,
    list_events,
    update_event,
)

events_bp = Blueprint("events", __name__, url_prefix="/api/events")


def _validate_event_payload(data, is_create=True):
    if is_create or "title" in data:
        if not (data.get("title") or "").strip():
            return "Event title is required."

    if "event_type" in data and data.get("event_type"):
        if data["event_type"] not in VALID_EVENT_TYPES:
            return f"Invalid event type. Choose one of: {', '.join(VALID_EVENT_TYPES)}."

    if is_create or "event_date" in data:
        event_date = (data.get("event_date") or "").strip()
        if not event_date:
            return "Event date is required."
        try:
            datetime.strptime(event_date, "%Y-%m-%d")
        except ValueError:
            return "Event date must be in YYYY-MM-DD format."

    event_time = (data.get("event_time") or "").strip()
    if event_time and len(event_time) > 20:
        return "Event time must be 20 characters or fewer."

    if "is_recurring_yearly" in data and not isinstance(
        data["is_recurring_yearly"], (bool, int)
    ):
        return "is_recurring_yearly must be a boolean."

    return None


@events_bp.route("", methods=["GET"])
@auth_required
def get_events():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"events": []})

    event_type = request.args.get("event_type")
    events = list_events(family_id, event_type=event_type)
    return jsonify({"events": events})


@events_bp.route("", methods=["POST"])
@admin_required
def add_event():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    err = _validate_event_payload(data, is_create=True)
    if err:
        return jsonify({"error": err}), 400

    event = create_event(family_id, g.current_user["id"], data)
    return jsonify({"event": event}), 201


@events_bp.route("/<int:event_id>", methods=["PUT"])
@admin_required
def edit_event(event_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    err = _validate_event_payload(data, is_create=False)
    if err:
        return jsonify({"error": err}), 400

    event = update_event(family_id, event_id, data)
    if not event:
        return jsonify({"error": "Event not found."}), 404
    return jsonify({"event": event})


@events_bp.route("/<int:event_id>", methods=["DELETE"])
@admin_required
def remove_event(event_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    deleted = delete_event(family_id, event_id)
    if not deleted:
        return jsonify({"error": "Event not found."}), 404
    return jsonify({"message": "Event deleted."})
