from datetime import datetime, timedelta, timezone

SQL_TIMESTAMP_FORMAT = "%Y-%m-%d %H:%M:%S"


def to_utc_iso(value):
    """Serialize a stored timestamp as ISO-8601 UTC ('...Z') so browsers convert it to local time.

    SQLite's CURRENT_TIMESTAMP is a UTC string. MySQL returns a naive datetime in the session
    time zone; this assumes that zone is UTC.
    """
    if value is None or value == "":
        return None
    if isinstance(value, str):
        value = datetime.strptime(value[: len("YYYY-MM-DD HH:MM:SS")], SQL_TIMESTAMP_FORMAT)
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def utc_timestamp_days_ago(days):
    """'YYYY-MM-DD HH:MM:SS' for `days` ago in UTC, to compare with CURRENT_TIMESTAMP columns."""
    return (datetime.now(timezone.utc) - timedelta(days=days)).strftime(SQL_TIMESTAMP_FORMAT)
