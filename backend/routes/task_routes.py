from flask import Blueprint, request, jsonify, g
from config.auth_utils import auth_required
from models.task_model import create_task, delete_task, list_tasks, update_task

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")


@tasks_bp.route("", methods=["GET"])
@auth_required
def get_tasks():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"tasks": []})
    status_filter = request.args.get("status")
    tasks = list_tasks(family_id, status_filter=status_filter)
    return jsonify({"tasks": tasks})


@tasks_bp.route("", methods=["POST"])
@auth_required
def add_task():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    if not (data.get("title") or "").strip():
        return jsonify({"error": "Task title is required."}), 400

    task = create_task(family_id, g.current_user["id"], data)
    return jsonify({"task": task}), 201


@tasks_bp.route("/<int:task_id>", methods=["PUT"])
@auth_required
def edit_task(task_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    task = update_task(family_id, task_id, data)
    if not task:
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"task": task})


@tasks_bp.route("/<int:task_id>/status", methods=["PATCH"])
@auth_required
def change_task_status(task_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    status = data.get("status")
    if status not in ("Pending", "In Progress", "Completed"):
        return jsonify({"error": "Status must be Pending, In Progress, or Completed."}), 400

    task = update_task(family_id, task_id, {"status": status})
    if not task:
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"task": task})


@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
@auth_required
def remove_task(task_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    if not delete_task(family_id, task_id):
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"message": "Task deleted."})
