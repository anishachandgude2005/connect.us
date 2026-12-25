from flask import Blueprint, g, jsonify, request

from config.auth_utils import family_required
from config.constants import (
    DOCUMENT_CATEGORIES,
    DOCUMENT_CATEGORY_DEFAULT,
    DOCUMENT_NOTES_MAX_LENGTH,
    EXPIRY_STATUSES,
)
from config.pagination import parse_list_params
from config.validation import (
    ValidationError,
    json_body,
    one_of,
    optional_date,
    optional_id,
    optional_text,
    optional_url,
    required_text,
)
from models.document_model import (
    can_manage_document,
    create_document,
    delete_document,
    get_document,
    list_documents,
    update_document,
)

documents_bp = Blueprint("documents", __name__, url_prefix="/api/documents")

SORTABLE_COLUMNS = {
    # Documents without an expiry date sort after every dated one.
    "expiry_date": "CASE WHEN d.expiry_date IS NULL THEN 1 ELSE 0 END, d.expiry_date",
    "title": "d.title",
    "created_at": "d.created_at",
}


def _document_not_found():
    return jsonify({"error": "Document not found."}), 404


def _with_permissions(document):
    return {**document, "can_manage": can_manage_document(g.current_user, document)}


def _document_details(data):
    issue_date = optional_date(data, "issue_date", "Issue date", allow_future=False)
    expiry_date = optional_date(data, "expiry_date", "Expiry date")
    if issue_date and expiry_date and expiry_date <= issue_date:
        raise ValidationError("Expiry date must be after the issue date.")
    category = optional_text(data, "category", "Category", 20) or DOCUMENT_CATEGORY_DEFAULT
    return {
        "title": required_text(data, "title", "Document title", 200),
        "category": one_of(category, DOCUMENT_CATEGORIES, "Category"),
        "owner_id": optional_id(data, "owner_id", "Owner"),
        "issue_date": issue_date,
        "expiry_date": expiry_date,
        "cloud_link": optional_url(data, "cloud_link", "Cloud link"),
        "notes": optional_text(data, "notes", "Notes", DOCUMENT_NOTES_MAX_LENGTH),
    }


def _managed_document(document_id):
    """Returns (document, error_response) for a document the current user may change."""
    document = get_document(g.current_user["family_id"], document_id)
    if not document:
        return None, _document_not_found()
    if not can_manage_document(g.current_user, document):
        return None, (jsonify({"error": "You can only change documents you added or own."}), 403)
    return document, None


@documents_bp.route("", methods=["GET"])
@family_required
def get_documents():
    list_params = parse_list_params(request.args, SORTABLE_COLUMNS, "expiry_date", tiebreaker="d.id")
    category = request.args.get("category") or None
    if category:
        one_of(category, DOCUMENT_CATEGORIES, "category")
    status = request.args.get("expiry_status") or None
    if status:
        one_of(status, EXPIRY_STATUSES, "expiry_status")

    documents, pagination, summary = list_documents(
        g.current_user["family_id"],
        list_params,
        category=category,
        status=status,
        owner_id=optional_id(request.args, "owner_id", "Owner"),
    )
    return jsonify({
        "documents": [_with_permissions(document) for document in documents],
        "pagination": pagination,
        "summary": summary,
    })


@documents_bp.route("", methods=["POST"])
@family_required
def add_document():
    """Any member may add documents; they then manage the ones they added or own."""
    document = create_document(g.current_user["family_id"], g.current_user["id"], _document_details(json_body()))
    return jsonify({"document": _with_permissions(document)}), 201


@documents_bp.route("/<int:document_id>", methods=["PUT"])
@family_required
def edit_document(document_id):
    _, error_response = _managed_document(document_id)
    if error_response:
        return error_response
    document = update_document(
        g.current_user["family_id"], document_id, g.current_user["id"], _document_details(json_body())
    )
    if not document:
        return _document_not_found()
    return jsonify({"document": _with_permissions(document)})


@documents_bp.route("/<int:document_id>", methods=["DELETE"])
@family_required
def remove_document(document_id):
    _, error_response = _managed_document(document_id)
    if error_response:
        return error_response
    if not delete_document(g.current_user["family_id"], document_id):
        return _document_not_found()
    return jsonify({"message": "Document deleted."})
