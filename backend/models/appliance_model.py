from config.constants import EXPIRY_STATUS_NOT_AVAILABLE, MAINTENANCE_STATUS_SCHEDULED
from config.db import get_db
from config.expiry import as_date_text, days_until, expiry_counts, expiry_filter, expiry_status, expiry_window
from config.pagination import fetch_page, search_filter
from config.timestamps import to_utc_iso
from models.maintenance_model import release_maintenance_tasks, sync_appliance_tasks

APPLIANCE_COLUMNS = (
    "name",
    "brand_model",
    "serial_number",
    "purchase_date",
    "warranty_end_date",
    "amc_start_date",
    "amc_end_date",
    "notes",
)
APPLIANCE_SEARCH_COLUMNS = ("a.name", "a.brand_model", "a.serial_number")
# The status literal is a constant, not user input; fetch_page reuses FROM params for its count query,
# so the SELECT list must not take params of its own.
APPLIANCE_SELECT = f"""
    SELECT a.id, a.name, a.brand_model, a.serial_number, a.purchase_date, a.warranty_end_date,
           a.amc_start_date, a.amc_end_date, a.notes, a.created_by, creator.full_name AS created_by_name,
           a.created_at, a.updated_at,
           (SELECT MIN(mr.maintenance_date) FROM maintenance_records mr
            WHERE mr.appliance_id = a.id AND mr.status = '{MAINTENANCE_STATUS_SCHEDULED}') AS next_maintenance_date,
           (SELECT COUNT(*) FROM maintenance_records mr WHERE mr.appliance_id = a.id) AS maintenance_count
"""
APPLIANCE_FROM = " FROM appliances a LEFT JOIN users creator ON creator.id = a.created_by"
COVER_COLUMNS = {"warranty_status": "a.warranty_end_date", "amc_status": "a.amc_end_date"}
# A scheduled visit on or before the given day (the end of the expiry window), overdue ones included.
SERVICE_DUE_SQL = (
    "EXISTS (SELECT 1 FROM maintenance_records mr WHERE mr.appliance_id = a.id "
    f"AND mr.status = '{MAINTENANCE_STATUS_SCHEDULED}' AND mr.maintenance_date <= %s)"
)


def serialize_appliance(row):
    warranty_end_date = as_date_text(row["warranty_end_date"])
    amc_end_date = as_date_text(row["amc_end_date"])
    next_maintenance_date = as_date_text(row["next_maintenance_date"])
    return {
        "id": row["id"],
        "name": row["name"],
        "brand_model": row.get("brand_model") or "",
        "serial_number": row.get("serial_number") or "",
        "purchase_date": as_date_text(row["purchase_date"]),
        "warranty_end_date": warranty_end_date,
        # No end date means no cover was recorded, not cover that never ends.
        "warranty_status": expiry_status(warranty_end_date, undated_status=EXPIRY_STATUS_NOT_AVAILABLE),
        "amc_start_date": as_date_text(row["amc_start_date"]),
        "amc_end_date": amc_end_date,
        "amc_status": expiry_status(amc_end_date, undated_status=EXPIRY_STATUS_NOT_AVAILABLE),
        "next_maintenance_date": next_maintenance_date,
        "days_until_next_maintenance": days_until(next_maintenance_date),
        "maintenance_count": int(row["maintenance_count"] or 0),
        "notes": row.get("notes") or "",
        "created_by": row["created_by"],
        "created_by_name": row.get("created_by_name") or "",
        "created_at": to_utc_iso(row.get("created_at")),
        "updated_at": to_utc_iso(row.get("updated_at")),
    }


def _summary(db, family_id, window):
    warranty_sql, warranty_params = expiry_counts("warranty_end_date", "warranty", window)
    amc_sql, amc_params = expiry_counts("amc_end_date", "amc", window)
    counts = db.fetch_one(
        f"SELECT COUNT(*) AS total, {warranty_sql}, {amc_sql} FROM appliances WHERE family_id = %s",
        (*warranty_params, *amc_params, family_id),
    )
    overdue = db.fetch_one(
        """
        SELECT COUNT(*) AS total FROM maintenance_records mr JOIN appliances a ON a.id = mr.appliance_id
        WHERE a.family_id = %s AND mr.status = %s AND mr.maintenance_date < %s
        """,
        (family_id, MAINTENANCE_STATUS_SCHEDULED, window["today"]),
    )
    return {
        "total": int(counts["total"] or 0),
        "warranty_expiring_soon": int(counts["warranty_expiring_soon"] or 0),
        "amc_expiring_soon": int(counts["amc_expiring_soon"] or 0),
        "maintenance_overdue": int(overdue["total"] or 0),
    }


def count_service_due(db, family_id, window):
    """Appliances with a visit due within the expiry window or overdue, as the `service` filter lists them."""
    row = db.fetch_one(
        f"SELECT COUNT(*) AS total FROM appliances a WHERE a.family_id = %s AND {SERVICE_DUE_SQL}",
        (family_id, window["warn_until"]),
    )
    return int(row["total"] or 0)


def list_appliances(family_id, list_params, *, warranty_status=None, amc_status=None, service_due=False):
    """Returns (appliances, pagination, summary); the summary counts the whole family, ignoring filters."""
    window = expiry_window()
    search_sql, params = search_filter(APPLIANCE_SEARCH_COLUMNS, list_params.search)
    from_sql = APPLIANCE_FROM + " WHERE a.family_id = %s" + search_sql
    params = (family_id, *params)
    for filter_name, status in (("warranty_status", warranty_status), ("amc_status", amc_status)):
        if status:
            status_sql, status_params = expiry_filter(
                COVER_COLUMNS[filter_name], status, window, undated_status=EXPIRY_STATUS_NOT_AVAILABLE
            )
            from_sql += status_sql
            params += status_params
    if service_due:
        from_sql += f" AND {SERVICE_DUE_SQL}"
        params += (window["warn_until"],)

    db = get_db()
    try:
        rows, pagination = fetch_page(
            db, select_sql=APPLIANCE_SELECT, from_sql=from_sql, params=params, list_params=list_params
        )
        return [serialize_appliance(row) for row in rows], pagination, _summary(db, family_id, window)
    finally:
        db.close()


def _fetch_appliance(db, family_id, appliance_id):
    return db.fetch_one(
        APPLIANCE_SELECT + APPLIANCE_FROM + " WHERE a.id = %s AND a.family_id = %s", (appliance_id, family_id)
    )


def get_appliance(family_id, appliance_id):
    db = get_db()
    try:
        row = _fetch_appliance(db, family_id, appliance_id)
        return serialize_appliance(row) if row else None
    finally:
        db.close()


def create_appliance(family_id, actor_id, details):
    db = get_db()
    try:
        with db.transaction():
            appliance_id = db.execute(
                f"INSERT INTO appliances ({', '.join(APPLIANCE_COLUMNS)}, family_id, created_by) "
                f"VALUES ({', '.join(['%s'] * len(APPLIANCE_COLUMNS))}, %s, %s)",
                (*(details[column] for column in APPLIANCE_COLUMNS), family_id, actor_id),
            )
            return serialize_appliance(_fetch_appliance(db, family_id, appliance_id))
    finally:
        db.close()


def update_appliance(family_id, appliance_id, details):
    """Full replace; returns None when the appliance is not in the family."""
    db = get_db()
    try:
        with db.transaction():
            if not _fetch_appliance(db, family_id, appliance_id):
                return None
            assignments = ", ".join(f"{column} = %s" for column in APPLIANCE_COLUMNS)
            db.execute(
                f"UPDATE appliances SET {assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND family_id = %s",
                (*(details[column] for column in APPLIANCE_COLUMNS), appliance_id, family_id),
            )
            # Task titles name the appliance.
            sync_appliance_tasks(db, family_id, appliance_id)
            return serialize_appliance(_fetch_appliance(db, family_id, appliance_id))
    finally:
        db.close()


def delete_appliance(family_id, appliance_id):
    """Deletes the appliance with its maintenance history; returns how many records went with it,
    or None when the appliance is not in the family."""
    db = get_db()
    try:
        with db.transaction():
            row = _fetch_appliance(db, family_id, appliance_id)
            if not row:
                return None
            release_maintenance_tasks(db, "appliance_id = %s", (appliance_id,))
            db.execute("DELETE FROM maintenance_records WHERE appliance_id = %s", (appliance_id,))
            db.execute("DELETE FROM appliances WHERE id = %s AND family_id = %s", (appliance_id, family_id))
            return int(row["maintenance_count"] or 0)
    finally:
        db.close()
