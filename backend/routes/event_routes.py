from flask import Blueprint, g, jsonify

from config.auth_utils import admin_required, family_required
from config.constants import EVENT_TYPE_OTHER, EVENT_TYPES, NOTES_MAX_LENGTH
from config.validation import (
    json_body,
    one_of,
    optional_bool,
    optional_id,
    optional_text,
    optional_time,
    required_date,
    required_text,
)
from models.event_model import create_event, delete_event, list_events, update_event

events_bp = Blueprint("events", __name__, url_prefix="/api/events")


def _event_details(data):
    event_type = optional_text(data, "event_type", "Event type", 60) or EVENT_TYPE_OTHER
    return {
        "title": required_text(data, "title", "Event title", 200),
        "event_type": one_of(event_type, EVENT_TYPES, "Event type"),
        "description": optional_text(data, "description", "Description", NOTES_MAX_LENGTH),
        "event_date": required_date(data, "event_date", "Event date"),
        "event_time": optional_time(data, "event_time", "Event time"),
        "location": optional_text(data, "location", "Location", 200),
        "is_recurring_yearly": optional_bool(data, "is_recurring_yearly", "Repeat yearly"),
        "related_user_id": optional_id(data, "related_user_id", "Related person"),
    }


@events_bp.route("", methods=["GET"])
@family_required
def get_events():
    """Every event with its next date. The calendar reads GET /api/calendar instead; the legacy
    dashboard still reads this until module 9."""
    return jsonify({"events": list_events(g.current_user["family_id"])})


@events_bp.route("", methods=["POST"])
@admin_required
def add_event():
    event = create_event(g.current_user["family_id"], g.current_user["id"], _event_details(json_body()))
    return jsonify({"event": event}), 201


@events_bp.route("/<int:event_id>", methods=["PUT"])
@admin_required
def edit_event(event_id):
    """A full replace of the event's fields."""
    event = update_event(g.current_user["family_id"], event_id, _event_details(json_body()))
    if not event:
        return jsonify({"error": "Event not found."}), 404
    return jsonify({"event": event})


@events_bp.route("/<int:event_id>", methods=["DELETE"])
@admin_required
def remove_event(event_id):
    if not delete_event(g.current_user["family_id"], event_id):
        return jsonify({"error": "Event not found."}), 404
    return jsonify({"message": "Event deleted."})
