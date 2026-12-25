import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from urllib.parse import urlparse

from flask import request

PHONE_PATTERN = re.compile(r"^\+?[0-9][0-9\s\-()]{6,19}$")
# 24-hour 'HH:MM', what <input type="time"> sends.
TIME_PATTERN = re.compile(r"^([01][0-9]|2[0-3]):[0-5][0-9]$")
PHONE_MAX_LENGTH = 20
DATE_FORMAT = "%Y-%m-%d"
URL_MAX_LENGTH = 2048
WEB_URL_SCHEMES = ("http", "https")
# DECIMAL(10, 2) columns.
MONEY_PLACES = Decimal("0.01")
MONEY_MAX = Decimal("99999999.99")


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


def required_date(data, field, label, *, allow_future=True):
    value = optional_date(data, field, label, allow_future=allow_future)
    if not value:
        raise ValidationError(f"{label} is required.")
    return value


def optional_time(data, field, label):
    """A 24-hour 'HH:MM' time, or None when empty."""
    value = optional_text(data, field, label, len("HH:MM"))
    if not value:
        return None
    if not TIME_PATTERN.match(value):
        raise ValidationError(f"{label} must be a valid time (HH:MM).")
    return value


def optional_bool(data, field, label):
    """A JSON true or false; missing means false."""
    value = data.get(field)
    if value is None:
        return False
    if not isinstance(value, bool):
        raise ValidationError(f"{label} must be true or false.")
    return value


def check_date_order(earlier, later, message, *, allow_same_day=False):
    """Both are ISO dates from optional_date, so text order is date order; blanks are skipped."""
    if earlier and later and (later < earlier or (later == earlier and not allow_same_day)):
        raise ValidationError(message)


def optional_money(data, field, label):
    """A non-negative amount with at most two decimal places, as a Decimal; empty means none."""
    value = data.get(field)
    if value is None or value == "":
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        raise ValidationError(f"{label} must be a number.")
    try:
        amount = Decimal(str(value).strip())
    except InvalidOperation:
        raise ValidationError(f"{label} must be a number.") from None
    if not amount.is_finite() or amount < 0:
        raise ValidationError(f"{label} must be zero or more.")
    if amount > MONEY_MAX:
        raise ValidationError(f"{label} must be at most {MONEY_MAX:,}.")
    if amount != amount.quantize(MONEY_PLACES):
        raise ValidationError(f"{label} can have at most two decimal places.")
    return amount.quantize(MONEY_PLACES)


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
