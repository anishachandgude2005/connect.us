from flask import Blueprint, jsonify, g

from config.auth_utils import auth_required
from config.validation import (
    json_body,
    optional_date,
    optional_phone,
    optional_text,
    required_text,
)
from models.user_model import serialize_user, update_profile

profile_bp = Blueprint("profile", __name__, url_prefix="/api/profile")


@profile_bp.route("", methods=["PUT"])
@auth_required
def update_profile_route():
    data = json_body()
    user = update_profile(
        g.current_user["id"],
        full_name=required_text(data, "full_name", "Full name", 120),
        phone=optional_phone(data, "phone"),
        date_of_birth=optional_date(data, "date_of_birth", "Date of birth", allow_future=False),
        relation=optional_text(data, "relation", "Relation", 60),
    )
    return jsonify({"user": serialize_user(user)})
