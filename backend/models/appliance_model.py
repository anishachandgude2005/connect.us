from datetime import date, datetime
from config.db import get_db
from models.task_model import create_task
from models.maintenance_model import (
    ensure_automatic_service_record,
    ensure_due_maintenance_tasks,
)

REMINDER_THRESHOLD_DAYS = 30


def _parse_date(date_str):
    if not date_str:
        return None
    try:
        return datetime.strptime(str(date_str)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def compute_expiry_status(date_str):
    """Return ('Active' | 'Expiring Soon' | 'Expired' | 'Not Available') for warranty/AMC."""
    parsed = _parse_date(date_str)
    if not parsed:
        return "Not Available"
    days_left = (parsed - date.today()).days
    if days_left < 0:
        return "Expired"
    if days_left <= REMINDER_THRESHOLD_DAYS:
        return "Expiring Soon"
    return "Active"


def compute_service_status(date_str):
    """Return ('Scheduled' | 'Due Soon' | 'Overdue' | 'Not Scheduled') for next_service_date."""
    parsed = _parse_date(date_str)
    if not parsed:
        return "Not Scheduled"
    days_left = (parsed - date.today()).days
    if days_left < 0:
        return "Overdue"
    if days_left <= REMINDER_THRESHOLD_DAYS:
        return "Due Soon"
    return "Scheduled"


def compute_reminder_stage(date_str):
    """Return 30-day, 15-day, 7-day, Overdue, or None for a deadline."""
    parsed = _parse_date(date_str)
    if not parsed:
        return None
    days_left = (parsed - date.today()).days
    if days_left < 0:
        return "Overdue"
    if days_left <= 7:
        return "7-day"
    if days_left <= 15:
        return "15-day"
    if days_left <= 30:
        return "30-day"
    return None


def _attach_statuses(appliance):
    if not appliance:
        return None
    appliance["warranty_status"] = compute_expiry_status(
        appliance.get("warranty_end_date")
    )
    appliance["amc_status"] = compute_expiry_status(appliance.get("amc_end_date"))
    appliance["service_status"] = compute_service_status(
        appliance.get("next_service_date")
    )
    appliance["warranty_reminder_stage"] = compute_reminder_stage(
        appliance.get("warranty_end_date")
    )
    appliance["amc_reminder_stage"] = compute_reminder_stage(
        appliance.get("amc_end_date")
    )
    appliance["service_reminder_stage"] = compute_reminder_stage(
        appliance.get("next_service_date")
    )
    return appliance


def _ensure_appliance_task(db, family_id, created_by, appliance, task_type):
    """Create a separate service or AMC renewal task without duplicating open tasks."""
    if task_type == "service":
        status = appliance.get("service_status")
        due_date = appliance.get("next_service_date")
        if status not in ("Due Soon", "Overdue") or not due_date:
            return
        title = f"Service {appliance['name']}"
        category = "Appliance Service"
        priority = "High" if status == "Overdue" else "Medium"
        marker = f"[Appliance #{appliance['id']} | service]"
        description = f"{marker} Scheduled maintenance for {appliance['name']} (due {due_date})."
    elif task_type == "amc":
        status = appliance.get("amc_status")
        due_date = appliance.get("amc_end_date")
        if status not in ("Expiring Soon", "Expired") or not due_date:
            return
        title = f"Renew AMC for {appliance['name']}"
        category = "Appliance AMC"
        priority = "High" if status == "Expired" else "Medium"
        marker = f"[Appliance #{appliance['id']} | amc]"
        description = f"{marker} AMC renewal for {appliance['name']} (ends {due_date})."
    else:
        return

    existing = db.fetch_one(
        """
        SELECT id FROM tasks
        WHERE family_id = %s AND category = %s AND description LIKE %s AND status != 'Completed'
        """,
        (family_id, category, f"%{marker}%"),
    )
    if existing:
        return

    create_task(
        family_id,
        created_by,
        {
            "title": title,
            "description": description,
            "assigned_to": created_by,
            "priority": priority,
            "category": category,
            "due_date": due_date,
        },
        db=db,
    )


def list_appliances(family_id):
    db = get_db()
    try:
        rows = db.fetch_all(
            "SELECT * FROM appliances WHERE family_id = %s ORDER BY created_at DESC",
            (family_id,),
        )
    finally:
        db.close()
    appliances = [_attach_statuses(row) for row in rows]
    for appliance in appliances:
        ensure_automatic_service_record(
            family_id, appliance.get("created_by"), appliance
        )
    ensure_due_maintenance_tasks(family_id)
    return appliances


def create_appliance(family_id, created_by, data):
    db = get_db()
    try:
        with db.transaction():
            interval = data.get("service_interval_days")
            interval_val = int(interval) if interval not in (None, "") else None

            appliance_id = db.execute(
                """
                INSERT INTO appliances (
                    family_id, name, brand_model, purchase_date,
                    warranty_end_date, amc_end_date, next_service_date,
                    service_interval_days, technician_name, technician_phone,
                    notes, created_by
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    family_id,
                    data["name"].strip(),
                    (data.get("brand_model") or "").strip(),
                    (data.get("purchase_date") or "").strip() or None,
                    (data.get("warranty_end_date") or "").strip() or None,
                    (data.get("amc_end_date") or "").strip() or None,
                    (data.get("next_service_date") or "").strip() or None,
                    interval_val,
                    (data.get("technician_name") or "").strip(),
                    (data.get("technician_phone") or "").strip(),
                    (data.get("notes") or "").strip(),
                    created_by,
                ),
            )
            row = db.fetch_one(
                "SELECT * FROM appliances WHERE id = %s AND family_id = %s",
                (appliance_id, family_id),
            )
            appliance = _attach_statuses(row)
            ensure_automatic_service_record(
                family_id, created_by, appliance, db=db
            )
            _ensure_appliance_task(db, family_id, created_by, appliance, "service")
            _ensure_appliance_task(db, family_id, created_by, appliance, "amc")
            return appliance
    finally:
        db.close()


def update_appliance(family_id, appliance_id, updated_by, data):
    db = get_db()
    try:
        with db.transaction():
            return _update_appliance_in_transaction(
                db, family_id, appliance_id, updated_by, data
            )
    finally:
        db.close()


def _update_appliance_in_transaction(db, family_id, appliance_id, updated_by, data):
    existing = db.fetch_one(
        "SELECT * FROM appliances WHERE id = %s AND family_id = %s",
        (appliance_id, family_id),
    )
    if not existing:
        return None

    name = (data.get("name") if "name" in data else existing["name"]).strip()
    brand_model = (
        (data.get("brand_model") or "").strip()
        if "brand_model" in data
        else existing["brand_model"]
    )
    purchase_date = (
        (data.get("purchase_date") or "").strip() or None
        if "purchase_date" in data
        else existing["purchase_date"]
    )
    warranty_end_date = (
        (data.get("warranty_end_date") or "").strip() or None
        if "warranty_end_date" in data
        else existing["warranty_end_date"]
    )
    amc_end_date = (
        (data.get("amc_end_date") or "").strip() or None
        if "amc_end_date" in data
        else existing["amc_end_date"]
    )
    next_service_date = (
        (data.get("next_service_date") or "").strip() or None
        if "next_service_date" in data
        else existing["next_service_date"]
    )
    if "service_interval_days" in data:
        raw_int = data.get("service_interval_days")
        service_interval_days = int(raw_int) if raw_int not in (None, "") else None
    else:
        service_interval_days = existing["service_interval_days"]

    technician_name = (
        (data.get("technician_name") or "").strip()
        if "technician_name" in data
        else existing["technician_name"]
    )
    technician_phone = (
        (data.get("technician_phone") or "").strip()
        if "technician_phone" in data
        else existing["technician_phone"]
    )
    notes = (
        (data.get("notes") or "").strip()
        if "notes" in data
        else existing["notes"]
    )

    db.execute(
        """
        UPDATE appliances
        SET name = %s, brand_model = %s, purchase_date = %s,
            warranty_end_date = %s, amc_end_date = %s,
            next_service_date = %s, service_interval_days = %s,
            technician_name = %s, technician_phone = %s, notes = %s,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = %s AND family_id = %s
        """,
        (
            name,
            brand_model,
            purchase_date,
            warranty_end_date,
            amc_end_date,
            next_service_date,
            service_interval_days,
            technician_name,
            technician_phone,
            notes,
            appliance_id,
            family_id,
        ),
    )
    row = db.fetch_one(
        "SELECT * FROM appliances WHERE id = %s AND family_id = %s",
        (appliance_id, family_id),
    )
    appliance = _attach_statuses(row)
    ensure_automatic_service_record(family_id, updated_by, appliance, db=db)
    _ensure_appliance_task(db, family_id, updated_by, appliance, "service")
    _ensure_appliance_task(db, family_id, updated_by, appliance, "amc")
    return appliance


def delete_appliance(family_id, appliance_id):
    db = get_db()
    try:
        existing = db.fetch_one(
            "SELECT id FROM appliances WHERE id = %s AND family_id = %s",
            (appliance_id, family_id),
        )
        if not existing:
            return False
        maintenance = db.fetch_one(
            "SELECT id FROM maintenance_records WHERE appliance_id = %s LIMIT 1",
            (appliance_id,),
        )
        if maintenance:
            raise ValueError(
                "Delete or retain the appliance's maintenance history before deleting it."
            )
        db.execute(
            "DELETE FROM appliances WHERE id = %s AND family_id = %s",
            (appliance_id, family_id),
        )
        return True
    finally:
        db.close()
