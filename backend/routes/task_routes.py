from flask import Blueprint, request, jsonify, g
from config.auth_utils import auth_required
from models.task_model import (
    create_task,
    delete_task,
    get_task_by_id,
    list_tasks,
    update_task,
)

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")


def _is_admin(user):
    return user.get("role") == "Family admin"


def _task_owner(user, task):
    user_id = user["id"]
    return (
        task.get("created_by") == user_id
        and task.get("assigned_to") == user_id
    )


def _can_update_status(user, task):
    return task.get("assigned_to") == user["id"]


@tasks_bp.route("", methods=["GET"])
@auth_required
def get_tasks():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"tasks": []})
    status_filter = request.args.get("status")
    tasks = list_tasks(
        family_id,
        status_filter=status_filter,
        user_id=g.current_user["id"],
        is_admin=_is_admin(g.current_user),
    )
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

    is_admin = _is_admin(g.current_user)
    if not is_admin:
        requested_assignee = data.get("assigned_to")
        if requested_assignee not in (None, ""):
            if isinstance(requested_assignee, bool):
                return jsonify({"error": "Invalid assigned user."}), 400
            try:
                requested_assignee = int(requested_assignee)
            except (OverflowError, TypeError, ValueError):
                return jsonify({"error": "Invalid assigned user."}), 400
            if requested_assignee != g.current_user["id"]:
                return jsonify({"error": "Members can only create tasks assigned to themselves."}), 403
        data["assigned_to"] = g.current_user["id"]
        data["status"] = "Pending"

    if data.get("status", "Pending") not in ("Pending", "In Progress", "Completed"):
        return jsonify({"error": "Invalid task status."}), 400

    try:
        task = create_task(family_id, g.current_user["id"], data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    return jsonify({"task": task}), 201


@tasks_bp.route("/<int:task_id>", methods=["PUT"])
@auth_required
def edit_task(task_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    user = g.current_user
    is_admin = _is_admin(user)
    existing = get_task_by_id(family_id, task_id)
    if not existing:
        return jsonify({"error": "Task not found."}), 404
    if not is_admin:
        if not _task_owner(user, existing):
            return jsonify({"error": "You cannot edit this task."}), 403
        if "assigned_to" in data:
            assigned_to = data["assigned_to"]
            if isinstance(assigned_to, bool):
                return jsonify({"error": "Invalid assigned user."}), 400
            try:
                assigned_to = int(assigned_to)
            except (OverflowError, TypeError, ValueError):
                return jsonify({"error": "Invalid assigned user."}), 400
            if assigned_to != user["id"]:
                return jsonify({"error": "Members cannot assign tasks to another member."}), 403

    if "status" in data and data["status"] not in (
        "Pending",
        "In Progress",
        "Completed",
    ):
        return jsonify({"error": "Invalid task status."}), 400

    try:
        task = update_task(
            family_id,
            task_id,
            data,
            requester_id=None if is_admin else user["id"],
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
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

    user = g.current_user
    is_admin = _is_admin(user)
    existing = get_task_by_id(family_id, task_id)
    if not existing:
        return jsonify({"error": "Task not found."}), 404
    if not is_admin and not _can_update_status(user, existing):
        return jsonify({"error": "You can only update tasks assigned to you."}), 403

    task = update_task(
        family_id,
        task_id,
        {"status": status},
        requester_id=None if is_admin else user["id"],
        assigned_status_only=not is_admin,
    )
    if not task:
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"task": task})


@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
@auth_required
def remove_task(task_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    user = g.current_user
    is_admin = _is_admin(user)
    existing = get_task_by_id(family_id, task_id)
    if not existing:
        return jsonify({"error": "Task not found."}), 404
    if not is_admin and not _task_owner(user, existing):
        return jsonify({"error": "You cannot delete this task."}), 403

    if not delete_task(
        family_id,
        task_id,
        requester_id=None if is_admin else user["id"],
    ):
        return jsonify({"error": "Task not found."}), 404
    return jsonify({"message": "Task deleted."})
