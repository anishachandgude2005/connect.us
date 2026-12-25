import re
from datetime import date, datetime
from urllib.parse import urlparse

from flask import request

PHONE_PATTERN = re.compile(r"^\+?[0-9][0-9\s\-()]{6,19}$")
PHONE_MAX_LENGTH = 20
DATE_FORMAT = "%Y-%m-%d"
URL_MAX_LENGTH = 2048
WEB_URL_SCHEMES = ("http", "https")


class ValidationError(Exception):
    """Bad client input; config.errors turns it into a 400 response."""

    def __init__(self, message):
        super().__init__(message)
        self.message = message


def json_body():
    data = request.get_json(silent=True)
    if data is None:
        return {}
    if not isinstance(data, dict):
        raise ValidationError("Request body must be a JSON object.")
    return data


def _within_length(value, label, max_length):
    if len(value) > max_length:
        raise ValidationError(f"{label} must be {max_length} characters or fewer.")
    return value


def required_text(data, field, label, max_length):
    value = data.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"{label} is required.")
    return _within_length(value.strip(), label, max_length)


def optional_text(data, field, label, max_length):
    value = data.get(field)
    if value is None:
        return ""
    if not isinstance(value, str):
        raise ValidationError(f"{label} must be text.")
    return _within_length(value.strip(), label, max_length)


def _valid_phone(value, label):
    if value and not PHONE_PATTERN.match(value):
        raise ValidationError(f"Enter a valid {label.lower()} number.")
    return value


def optional_phone(data, field, label="Phone"):
    return _valid_phone(optional_text(data, field, label, PHONE_MAX_LENGTH), label)


def required_phone(data, field, label="Phone"):
    return _valid_phone(required_text(data, field, label, PHONE_MAX_LENGTH), label)


def optional_date(data, field, label, *, allow_future=True):
    value = optional_text(data, field, label, len("YYYY-MM-DD"))
    if not value:
        return None
    try:
        parsed = datetime.strptime(value, DATE_FORMAT).date()
    except ValueError:
        raise ValidationError(f"{label} must be a valid date (YYYY-MM-DD).") from None
    if not allow_future and parsed > date.today():
        raise ValidationError(f"{label} cannot be in the future.")
    # strptime accepts 2026-1-5; dates are compared as ISO text in SQL, so store the padded form.
    return parsed.isoformat()


def one_of(value, allowed, label):
    if value not in allowed:
        raise ValidationError(f"{label} must be one of: {', '.join(allowed)}.")
    return value


def optional_url(data, field, label):
    """A web address; other schemes (javascript:, file:) are refused because the link is rendered."""
    value = optional_text(data, field, label, URL_MAX_LENGTH)
    if value:
        parsed = urlparse(value)
        if parsed.scheme.lower() not in WEB_URL_SCHEMES or not parsed.netloc:
            raise ValidationError(f"{label} must be a full web address starting with http:// or https://.")
    return value


def optional_id(data, field, label):
    """A record id from JSON or a query string; empty means none."""
    value = data.get(field)
    if value is None or value == "":
        return None
    if isinstance(value, str) and value.strip().isdigit():
        value = int(value)
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        raise ValidationError(f"{label} is not valid.")
    return value
