from flask import jsonify
from werkzeug.exceptions import HTTPException

from config.validation import ValidationError


def register_error_handlers(app):
    """Every error leaves the API as JSON `{"error": ...}`, never an HTML page."""

    @app.errorhandler(ValidationError)
    def handle_validation_error(error):
        return jsonify({"error": error.message}), 400

    @app.errorhandler(HTTPException)
    def handle_http_error(error):
        return jsonify({"error": error.description}), error.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(error):
        app.logger.exception("Unhandled error while serving the request")
        return jsonify({"error": "Something went wrong. Please try again."}), 500
