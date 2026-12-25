from datetime import datetime
from flask import Blueprint, request, jsonify, g
from config.auth_utils import admin_required, auth_required
from models.document_model import (
    VALID_CATEGORIES,
    create_document,
    delete_document,
    list_documents,
    update_document,
)

documents_bp = Blueprint("documents", __name__, url_prefix="/api/documents")


def _validate_document_payload(data, is_create=True):
    if is_create or "title" in data:
        if not (data.get("title") or "").strip():
            return "Document title is required."

    if "category" in data and data.get("category"):
        if data["category"] not in VALID_CATEGORIES:
            return f"Invalid category. Choose one of: {', '.join(VALID_CATEGORIES)}."

    expiry_date = (data.get("expiry_date") or "").strip()
    if expiry_date:
        try:
            datetime.strptime(expiry_date, "%Y-%m-%d")
        except ValueError:
            return "Expiry date must be in YYYY-MM-DD format."

    cloud_link = (data.get("cloud_link") or "").strip()
    if cloud_link and not (
        cloud_link.startswith("http://") or cloud_link.startswith("https://")
    ):
        return "Cloud link must start with http:// or https://."

    return None


@documents_bp.route("", methods=["GET"])
@auth_required
def get_documents():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"documents": []})

    category_filter = request.args.get("category")
    status_filter = request.args.get("status")
    docs = list_documents(
        family_id,
        category_filter=category_filter,
        status_filter=status_filter,
    )
    return jsonify({"documents": docs})


@documents_bp.route("", methods=["POST"])
@admin_required
def add_document():
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "Create or join a family first."}), 400

    data = request.get_json() or {}
    err = _validate_document_payload(data, is_create=True)
    if err:
        return jsonify({"error": err}), 400

    try:
        doc = create_document(family_id, g.current_user["id"], data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    return jsonify({"document": doc}), 201


@documents_bp.route("/<int:doc_id>", methods=["PUT"])
@admin_required
def edit_document(doc_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    data = request.get_json() or {}
    err = _validate_document_payload(data, is_create=False)
    if err:
        return jsonify({"error": err}), 400

    try:
        doc = update_document(family_id, doc_id, g.current_user["id"], data)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    if not doc:
        return jsonify({"error": "Document not found."}), 404
    return jsonify({"document": doc})


@documents_bp.route("/<int:doc_id>", methods=["DELETE"])
@admin_required
def remove_document(doc_id):
    family_id = g.current_user.get("family_id")
    if not family_id:
        return jsonify({"error": "No active family workspace."}), 400

    deleted = delete_document(family_id, doc_id)
    if not deleted:
        return jsonify({"error": "Document not found."}), 404
    return jsonify({"message": "Document deleted."})
