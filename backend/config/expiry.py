"""One rule for every end date the app tracks: document expiry, warranty end and AMC end."""
from datetime import date, timedelta

from config.constants import (
    EXPIRY_STATUS_EXPIRED,
    EXPIRY_STATUS_EXPIRING_SOON,
    EXPIRY_STATUS_NOT_AVAILABLE,
    EXPIRY_STATUS_VALID,
    EXPIRY_WARNING_DAYS,
)


def expiry_window(today=None):
    """Today and the last day that still counts as expiring soon, as ISO text for SQL."""
    today = today or date.today()
    return {"today": today.isoformat(), "warn_until": (today + timedelta(days=EXPIRY_WARNING_DAYS)).isoformat()}


def as_date_text(value):
    """MySQL returns date objects and SQLite returns text; the API sends 'YYYY-MM-DD' either way."""
    return str(value)[:10] if value else None


def format_display_date(value):
    """'23 Dec 2026', as the frontend's formatDate shows dates, for text the API writes itself."""
    if not value:
        return ""
    day = date.fromisoformat(as_date_text(value))
    return f"{day.day} {day:%b %Y}"


def days_until(value, today=None):
    if not value:
        return None
    return (date.fromisoformat(as_date_text(value)) - (today or date.today())).days


def expiry_status(value, *, undated_status, today=None):
    remaining = days_until(value, today)
    if remaining is None:
        return undated_status
    if remaining < 0:
        return EXPIRY_STATUS_EXPIRED
    return EXPIRY_STATUS_EXPIRING_SOON if remaining <= EXPIRY_WARNING_DAYS else EXPIRY_STATUS_VALID


def expiry_filter(column, status, window, *, undated_status):
    """An ' AND …' condition and its params selecting rows whose `column` has `status`."""
    if status == EXPIRY_STATUS_NOT_AVAILABLE:
        return f" AND {column} IS NULL", ()
    conditions = {
        EXPIRY_STATUS_EXPIRED: (f"{column} < %s", (window["today"],)),
        EXPIRY_STATUS_EXPIRING_SOON: (f"{column} >= %s AND {column} <= %s", (window["today"], window["warn_until"])),
        EXPIRY_STATUS_VALID: (f"{column} > %s", (window["warn_until"],)),
    }
    condition, params = conditions[status]
    if status == undated_status:
        condition = f"({column} IS NULL OR {condition})"
    return f" AND {condition}", params


def expiry_counts(column, alias, window):
    """SELECT fragments counting `<alias>_expired` and `<alias>_expiring_soon` rows, with their params."""
    sql = (
        f"SUM(CASE WHEN {column} < %s THEN 1 ELSE 0 END) AS {alias}_expired, "
        f"SUM(CASE WHEN {column} >= %s AND {column} <= %s THEN 1 ELSE 0 END) AS {alias}_expiring_soon"
    )
    return sql, (window["today"], window["today"], window["warn_until"])
