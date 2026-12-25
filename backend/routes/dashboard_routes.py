from flask import Blueprint, g, jsonify

from config.auth_utils import family_required
from models.dashboard_model import get_dashboard

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.route("", methods=["GET"])
@family_required
def dashboard():
    return jsonify(get_dashboard(g.current_user["family_id"], g.current_user))
