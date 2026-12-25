from datetime import date

from flask import Blueprint, g, jsonify, request

from config.auth_utils import family_required
from config.constants import CALENDAR_MAX_RANGE_DAYS
from config.validation import ValidationError, check_date_order, required_date
from models.calendar_model import calendar_items

calendar_bp = Blueprint("calendar", __name__, url_prefix="/api/calendar")


@calendar_bp.route("", methods=["GET"])
@family_required
def get_calendar():
    """`?from=YYYY-MM-DD&to=YYYY-MM-DD` (inclusive): every item in that range, in day order."""
    start = required_date(request.args, "from", "From date")
    end = required_date(request.args, "to", "To date")
    check_date_order(start, end, "To date must be on or after the from date.", allow_same_day=True)
    start_day, end_day = date.fromisoformat(start), date.fromisoformat(end)
    if (end_day - start_day).days >= CALENDAR_MAX_RANGE_DAYS:
        raise ValidationError(f"Choose a range of {CALENDAR_MAX_RANGE_DAYS} days or fewer.")
    items = calendar_items(g.current_user["family_id"], g.current_user, start_day, end_day)
    return jsonify({"items": items, "range": {"from": start, "to": end}})
