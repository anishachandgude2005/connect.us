from flask import Blueprint, g, jsonify, request

from config.auth_utils import family_required
from config.constants import (
    NOTES_MAX_LENGTH,
    PRIORITIES,
    PRIORITY_MEDIUM,
    TASK_FILTER_STATUSES,
    TASK_ORIGINS,
    TASK_STATUS_COMPLETED,
    TASK_STATUSES,
)
from config.pagination import parse_list_params
from config.validation import (
    json_body,
    one_of,
    optional_date,
    optional_id,
    optional_text,
    required_text,
)
from models.task_model import (
    PRIORITY_RANK_SQL,
    TASK_ASSIGNEE_LOCKED,
    TASK_AUTO_LOCKED,
    TASK_NOT_ASSIGNEE,
    TASK_NOT_CREATOR,
    TASK_NOT_FOUND,
    change_task_status,
    create_task,
    delete_denial,
    delete_task,
    edit_denial,
    list_tasks,
    status_denial,
    update_task,
)

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")

SORTABLE_COLUMNS = {
    # Open work first, soonest due first, undated last.
    "due_date": (
        f"CASE WHEN t.status = '{TASK_STATUS_COMPLETED}' THEN 1 ELSE 0 END, "
        "CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date"
    ),
    "priority": PRIORITY_RANK_SQL,
    "created_at": "t.created_at",
}
OUTCOME_ERRORS = {
    TASK_NOT_FOUND: ("Task not found.", 404),
    TASK_NOT_CREATOR: ("You can only change tasks you created.", 403),
    TASK_NOT_ASSIGNEE: ("You can only update tasks assigned to you.", 403),
    TASK_ASSIGNEE_LOCKED: ("Only an admin can assign a task to someone else.", 403),
    TASK_AUTO_LOCKED: (
        "This task was added automatically. Change its document or maintenance visit instead.",
        409,
    ),
}


def _error_response(outcome):
    message, status_code = OUTCOME_ERRORS[outcome]
    return jsonify({"error": message}), status_code


def _with_permissions(task):
    user = g.current_user
    return {
        **task,
        "can_edit": edit_denial(user, task) is None,
        "can_delete": delete_denial(user, task) is None,
        "can_change_status": status_denial(user, task) is None,
    }


def _task_response(outcome, task, status_code=200):
    if outcome:
        return _error_response(outcome)
    return jsonify({"task": _with_permissions(task)}), status_code


def _task_details(data):
    priority = optional_text(data, "priority", "Priority", 10) or PRIORITY_MEDIUM
    return {
        "title": required_text(data, "title", "Task title", 200),
        "description": optional_text(data, "description", "Description", NOTES_MAX_LENGTH),
        "assigned_to": optional_id(data, "assigned_to", "Assignee"),
        "priority": one_of(priority, PRIORITIES, "Priority"),
        "due_date": optional_date(data, "due_date", "Due date"),
    }


@tasks_bp.route("", methods=["GET"])
@family_required
def get_tasks():
    list_params = parse_list_params(request.args, SORTABLE_COLUMNS, "due_date", tiebreaker="t.id")
    status = request.args.get("status") or None
    if status:
        one_of(status, TASK_FILTER_STATUSES, "status")
    priority = request.args.get("priority") or None
    if priority:
        one_of(priority, PRIORITIES, "priority")
    origin = request.args.get("origin") or None
    if origin:
        one_of(origin, TASK_ORIGINS, "origin")

    tasks, pagination, summary = list_tasks(
        g.current_user["family_id"],
        g.current_user,
        list_params,
        status=status,
        priority=priority,
        assigned_to=optional_id(request.args, "assigned_to", "Assignee"),
        origin=origin,
        task_id=optional_id(request.args, "id", "Task"),
    )
    return jsonify({
        "tasks": [_with_permissions(task) for task in tasks],
        "pagination": pagination,
        "summary": summary,
    })


@tasks_bp.route("", methods=["POST"])
@family_required
def add_task():
    """Admins assign anyone in the family; members add tasks for themselves."""
    outcome, task = create_task(g.current_user["family_id"], g.current_user, _task_details(json_body()))
    return _task_response(outcome, task, 201)


@tasks_bp.route("/<int:task_id>", methods=["PUT"])
@family_required
def edit_task(task_id):
    return _task_response(*update_task(g.current_user["family_id"], task_id, g.current_user, _task_details(json_body())))


@tasks_bp.route("/<int:task_id>/status", methods=["PATCH"])
@family_required
def update_task_status(task_id):
    status = required_text(json_body(), "status", "Status", 20)
    one_of(status, TASK_STATUSES, "Status")
    return _task_response(*change_task_status(g.current_user["family_id"], task_id, g.current_user, status))


@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
@family_required
def remove_task(task_id):
    outcome = delete_task(g.current_user["family_id"], task_id, g.current_user)
    if outcome:
        return _error_response(outcome)
    return jsonify({"message": "Task deleted."})
