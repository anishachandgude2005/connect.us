from datetime import date, datetime, timedelta

from config.db import INTEGRITY_ERRORS, get_db, is_unique_constraint_error
from models.task_model import create_task, update_task

REMINDER_THRESHOLD_DAYS = 30


def _parse_date(value):
    if not value:
        return None
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def _serialize_record(record):
    if not record:
        return record
    for field in ("maintenance_date", "completion_date"):
        if record.get(field):
            record[field] = str(record[field])[:10]
    if record.get("cost") is not None:
        record["cost"] = float(record["cost"])
    display_status = record["status"]
    scheduled_date = _parse_date(record.get("maintenance_date"))
    if (
        display_status == "Scheduled"
        and scheduled_date
        and scheduled_date < date.today()
    ):
        display_status = "Overdue"
    record["display_status"] = display_status
    return record


def _is_due_for_task(maintenance_date):
    scheduled_date = _parse_date(maintenance_date)
    if not scheduled_date:
        return False
    return (scheduled_date - date.today()).days <= REMINDER_THRESHOLD_DAYS


def _get_maintenance(db, family_id, maintenance_id):
    return _serialize_record(db.fetch_one(
        """
        SELECT mr.*, a.name AS appliance_name, a.family_id
        FROM maintenance_records mr
        JOIN appliances a ON a.id = mr.appliance_id
        WHERE mr.id = %s AND a.family_id = %s
        """,
        (maintenance_id, family_id),
    ))


def _ensure_maintenance_task(family_id, created_by, maintenance, db=None):
    if (
        maintenance.get("reminder_dismissed")
        or maintenance["status"] != "Scheduled"
        or not _is_due_for_task(
            maintenance["maintenance_date"]
        )
    ):
        return

    owns_db = db is None
    if owns_db:
        db = get_db()
    try:
        if owns_db:
            with db.transaction():
                _ensure_maintenance_task_in_transaction(
                    family_id, created_by, maintenance, db
                )
        else:
            _ensure_maintenance_task_in_transaction(
                family_id, created_by, maintenance, db
            )
    finally:
        if owns_db:
            db.close()


def _ensure_maintenance_task_in_transaction(
    family_id, created_by, maintenance, db
):
    current = db.fetch_one(
        """
        SELECT mr.status, mr.reminder_dismissed, mr.maintenance_date
        FROM maintenance_records mr
        JOIN appliances a ON a.id = mr.appliance_id
        WHERE mr.id = %s AND a.family_id = %s
        """,
        (maintenance["id"], family_id),
    )
    if (
        not current
        or current["reminder_dismissed"]
        or current["status"] != "Scheduled"
        or not _is_due_for_task(current["maintenance_date"])
    ):
        return
    maintenance = {**maintenance, **current}

    marker = (
        f"[Appliance #{maintenance['appliance_id']} | service]"
        if maintenance["maintenance_type"] == "Scheduled"
        else f"[Maintenance #{maintenance['id']}]"
    )
    description = (
        f"{marker} Scheduled maintenance for {maintenance['appliance_name']} "
        f"(due {maintenance['maintenance_date']})."
    )
    priority = (
        "High"
        if (_parse_date(maintenance["maintenance_date"]) - date.today()).days < 0
        else "Medium"
    )

    existing = db.fetch_one(
        "SELECT id FROM tasks WHERE maintenance_id = %s AND family_id = %s",
        (maintenance["id"], family_id),
    )
    if existing:
        return

    legacy = None
    if maintenance["maintenance_type"] == "Scheduled":
        legacy = db.fetch_one(
            """
            SELECT id FROM tasks
            WHERE family_id = %s AND category = 'Appliance Service'
              AND description LIKE %s AND status != 'Completed'
              AND maintenance_id IS NULL
            ORDER BY id ASC LIMIT 1
            """,
            (family_id, f"%{marker}%"),
        )
    if legacy:
        try:
            db.execute(
                """
                UPDATE tasks
                SET maintenance_id = %s, due_date = %s, description = %s,
                    priority = %s, updated_at = CURRENT_TIMESTAMP
                WHERE id = %s AND family_id = %s AND maintenance_id IS NULL
                """,
                (
                    maintenance["id"],
                    maintenance["maintenance_date"],
                    description,
                    priority,
                    legacy["id"],
                    family_id,
                ),
            )
            if db.fetch_one(
                "SELECT id FROM tasks WHERE maintenance_id = %s AND family_id = %s",
                (maintenance["id"], family_id),
            ):
                return
        except INTEGRITY_ERRORS as exc:
            if not is_unique_constraint_error(exc):
                raise
            if db.fetch_one(
                "SELECT id FROM tasks WHERE maintenance_id = %s AND family_id = %s",
                (maintenance["id"], family_id),
            ):
                return
            raise

    try:
        create_task(
            family_id,
            created_by,
            {
                "title": f"Service {maintenance['appliance_name']}",
                "description": description,
                "assigned_to": created_by,
                "priority": priority,
                "category": "Appliance Service",
                "due_date": maintenance["maintenance_date"],
            },
            maintenance_id=maintenance["id"],
            db=db,
        )
    except INTEGRITY_ERRORS as exc:
        if not is_unique_constraint_error(exc):
            raise
        if not db.fetch_one(
            "SELECT id FROM tasks WHERE maintenance_id = %s AND family_id = %s",
            (maintenance["id"], family_id),
        ):
            raise


def ensure_due_maintenance_tasks(family_id):
    db = get_db()
    try:
        records = db.fetch_all(
            """
            SELECT mr.*, a.name AS appliance_name
            FROM maintenance_records mr
            JOIN appliances a ON a.id = mr.appliance_id
            WHERE a.family_id = %s
              AND mr.status = 'Scheduled'
              AND mr.reminder_dismissed = 0
            """,
            (family_id,),
        )
    finally:
        db.close()
    for record in records:
        _ensure_maintenance_task(family_id, record["created_by"], _serialize_record(record))


def list_maintenance_records(family_id, appliance_id):
    db = get_db()
    try:
        appliance = db.fetch_one(
            "SELECT id FROM appliances WHERE id = %s AND family_id = %s",
            (appliance_id, family_id),
        )
        if not appliance:
            return None
        records = db.fetch_all(
            """
            SELECT mr.*, a.name AS appliance_name
            FROM maintenance_records mr
            JOIN appliances a ON a.id = mr.appliance_id
            WHERE mr.appliance_id = %s AND a.family_id = %s
            ORDER BY mr.maintenance_date DESC, mr.id DESC
            """,
            (appliance_id, family_id),
        )
        return [_serialize_record(record) for record in records]
    finally:
        db.close()


def _create_maintenance_record(db, family_id, appliance_id, created_by, data, source):
    appliance = db.fetch_one(
        "SELECT id, name FROM appliances WHERE id = %s AND family_id = %s",
        (appliance_id, family_id),
    )
    if not appliance:
        return None

    maintenance_type = data.get("maintenance_type", "Scheduled")
    maintenance_date = data["maintenance_date"]
    existing = db.fetch_one(
        """
        SELECT id FROM maintenance_records
        WHERE appliance_id = %s AND maintenance_date = %s
          AND maintenance_type = %s
        """,
        (appliance_id, maintenance_date, maintenance_type),
    )
    if existing:
        if source == "automatic":
            maintenance = _get_maintenance(db, family_id, existing["id"])
        else:
            raise ValueError("A matching maintenance record already exists.")
    else:
        record_id = db.execute(
            """
            INSERT INTO maintenance_records (
                appliance_id, maintenance_type, source, maintenance_date,
                status, completion_date, cost, service_provider, notes, created_by
            )
            VALUES (%s, %s, %s, %s, 'Scheduled', NULL, %s, %s, %s, %s)
            """,
            (
                appliance_id,
                maintenance_type,
                source,
                maintenance_date,
                data.get("cost"),
                (data.get("service_provider") or "").strip(),
                (data.get("notes") or "").strip(),
                created_by,
            ),
        )
        maintenance = _get_maintenance(db, family_id, record_id)
    if maintenance and maintenance["status"] == "Scheduled":
        _ensure_maintenance_task(family_id, created_by, maintenance, db=db)
    return maintenance


def create_maintenance_record(family_id, appliance_id, created_by, data, source="manual"):
    db = get_db()
    try:
        with db.transaction():
            return _create_maintenance_record(
                db, family_id, appliance_id, created_by, data, source
            )
    finally:
        db.close()


def _ensure_automatic_service_record(db, family_id, created_by, appliance):
    service_date = appliance.get("next_service_date")
    if not service_date:
        pending_records = db.fetch_all(
            """
            SELECT id FROM maintenance_records
            WHERE appliance_id = %s AND source = 'automatic'
              AND maintenance_type = 'Scheduled' AND status = 'Scheduled'
            """,
            (appliance["id"],),
        )
        for record in pending_records:
            linked_tasks = db.fetch_all(
                "SELECT id, status FROM tasks WHERE maintenance_id = %s",
                (record["id"],),
            )
            for task in linked_tasks:
                if task["status"] in ("Completed", "In Progress"):
                    db.execute(
                        """
                        UPDATE tasks SET maintenance_id = NULL,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE id = %s AND maintenance_id = %s
                        """,
                        (task["id"], record["id"]),
                    )
                else:
                    db.execute(
                        "DELETE FROM tasks WHERE id = %s AND maintenance_id = %s",
                        (task["id"], record["id"]),
                    )
            db.execute(
                """
                UPDATE maintenance_records
                SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
                WHERE id = %s AND status = 'Scheduled'
                """,
                (record["id"],),
            )
        return None
    service_date = str(service_date)[:10]
    scheduled = db.fetch_one(
        """
        SELECT id FROM maintenance_records
        WHERE appliance_id = %s AND source = 'automatic'
          AND maintenance_type = 'Scheduled' AND status = 'Scheduled'
          AND maintenance_date = %s
        """,
        (appliance["id"], service_date),
    )
    pending = scheduled or db.fetch_one(
        """
        SELECT id FROM maintenance_records
        WHERE appliance_id = %s AND source = 'automatic'
          AND maintenance_type = 'Scheduled' AND status = 'Scheduled'
        ORDER BY id ASC LIMIT 1
        """,
        (appliance["id"],),
    )
    if pending:
        record = _update_maintenance_record(
            db, family_id, pending["id"], {"maintenance_date": service_date}
        )
        if record:
            _ensure_maintenance_task(family_id, created_by, record, db=db)
        return record

    cancelled = db.fetch_one(
        """
        SELECT id FROM maintenance_records
        WHERE appliance_id = %s AND source = 'automatic'
          AND maintenance_type = 'Scheduled' AND status = 'Cancelled'
          AND maintenance_date = %s
        """,
        (appliance["id"], service_date),
    )
    if cancelled:
        db.execute(
            """
            UPDATE maintenance_records
            SET status = 'Scheduled', reminder_dismissed = 0,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = %s AND status = 'Cancelled'
            """,
            (cancelled["id"],),
        )
        record = _get_maintenance(db, family_id, cancelled["id"])
        _ensure_maintenance_task(family_id, created_by, record, db=db)
        return record

    return _create_maintenance_record(
        db,
        family_id,
        appliance["id"],
        created_by,
        {
            "maintenance_type": "Scheduled",
            "maintenance_date": service_date,
            "status": "Scheduled",
        },
        source="automatic",
    )


def ensure_automatic_service_record(family_id, created_by, appliance, db=None):
    owns_db = db is None
    if owns_db:
        db = get_db()
    try:
        if owns_db:
            with db.transaction():
                return _ensure_automatic_service_record(
                    db, family_id, created_by, appliance
                )
        return _ensure_automatic_service_record(db, family_id, created_by, appliance)
    finally:
        if owns_db:
            db.close()


def _update_maintenance_record(db, family_id, maintenance_id, data):
    existing = _get_maintenance(db, family_id, maintenance_id)
    if not existing:
        return None
    if existing["status"] == "Completed":
        raise ValueError("Completed maintenance records cannot be edited.")

    maintenance_type = data.get("maintenance_type", existing["maintenance_type"])
    maintenance_date = data.get(
        "maintenance_date", str(existing["maintenance_date"])[:10]
    )
    duplicate = db.fetch_one(
        """
        SELECT id FROM maintenance_records
        WHERE appliance_id = %s AND maintenance_date = %s
          AND maintenance_type = %s AND id != %s
        """,
        (
            existing["appliance_id"],
            maintenance_date,
            maintenance_type,
            maintenance_id,
        ),
    )
    if duplicate:
        raise ValueError("A matching maintenance record already exists.")

    db.execute(
        """
        UPDATE maintenance_records
        SET maintenance_type = %s, maintenance_date = %s,
            cost = %s, service_provider = %s, notes = %s,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = %s
        """,
        (
            maintenance_type,
            maintenance_date,
            data.get("cost", existing["cost"]),
            (
                data.get("service_provider", existing.get("service_provider") or "")
                or ""
            ).strip(),
            (data.get("notes", existing.get("notes") or "") or "").strip(),
            maintenance_id,
        ),
    )
    updated = _get_maintenance(db, family_id, maintenance_id)
    linked_task = db.fetch_one(
        "SELECT id FROM tasks WHERE maintenance_id = %s AND family_id = %s",
        (maintenance_id, family_id),
    )
    if linked_task:
        update_task(
            family_id,
            linked_task["id"],
            {"due_date": updated["maintenance_date"]},
            db=db,
        )
    return updated


def update_maintenance_record(family_id, maintenance_id, data):
    db = get_db()
    try:
        with db.transaction():
            return _update_maintenance_record(
                db, family_id, maintenance_id, data
            )
    finally:
        db.close()


def complete_maintenance_record(family_id, maintenance_id, completed_by, data):
    db = get_db()
    try:
        with db.transaction():
            maintenance = _get_maintenance(db, family_id, maintenance_id)
            if not maintenance:
                return None
            if maintenance["status"] == "Completed":
                completion_date = (
                    str(maintenance["completion_date"])[:10]
                    if maintenance.get("completion_date")
                    else date.today().isoformat()
                )
            else:
                completion_date = data.get("completion_date") or date.today().isoformat()
                service_provider = (
                    data.get(
                        "service_provider", maintenance.get("service_provider") or ""
                    )
                    or ""
                ).strip()
                notes = (
                    data.get("notes", maintenance.get("notes") or "") or ""
                ).strip()
                db.execute(
                    """
                    UPDATE maintenance_records
                    SET status = 'Completed', completion_date = %s, cost = %s,
                        service_provider = %s, notes = %s,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = %s
                    """,
                    (
                        completion_date,
                        data.get("cost", maintenance.get("cost")),
                        service_provider,
                        notes,
                        maintenance_id,
                    ),
                )
            appliance_id = maintenance["appliance_id"]
            appliance = db.fetch_one(
                """
                SELECT id, name, service_interval_days
                FROM appliances
                WHERE id = %s AND family_id = %s
                """,
                (appliance_id, family_id),
            )
            if not appliance:
                raise RuntimeError("Maintenance appliance was not found in its family.")

            interval = appliance.get("service_interval_days")
            next_service_date = None
            if (
                maintenance["maintenance_type"] == "Scheduled"
                and interval
                and int(interval) > 0
            ):
                completion_day = _parse_date(completion_date)
                if not completion_day:
                    raise ValueError("Completion date must be a valid ISO date.")
                next_service_date = (
                    completion_day + timedelta(days=int(interval))
                ).isoformat()
                db.execute(
                    """
                    UPDATE appliances
                    SET next_service_date = %s, updated_at = CURRENT_TIMESTAMP
                    WHERE id = %s AND family_id = %s
                    """,
                    (next_service_date, appliance_id, family_id),
                )

            linked_task = db.fetch_one(
                "SELECT id, status FROM tasks WHERE maintenance_id = %s AND family_id = %s",
                (maintenance_id, family_id),
            )
            if linked_task and linked_task["status"] != "Completed":
                update_task(
                    family_id,
                    linked_task["id"],
                    {"status": "Completed"},
                    db=db,
                )

            if next_service_date:
                next_appliance = dict(appliance)
                next_appliance["next_service_date"] = next_service_date
                _ensure_automatic_service_record(
                    db, family_id, completed_by, next_appliance
                )

            return _get_maintenance(db, family_id, maintenance_id)
    finally:
        db.close()
