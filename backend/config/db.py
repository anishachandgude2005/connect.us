import os
import sqlite3
from contextlib import contextmanager
from decimal import Decimal
from dotenv import load_dotenv

load_dotenv()

try:
    from mysql.connector.errors import IntegrityError as MySQLIntegrityError
except ModuleNotFoundError:
    MySQLIntegrityError = None

INTEGRITY_ERRORS = (sqlite3.IntegrityError,) + (
    (MySQLIntegrityError,) if MySQLIntegrityError else ()
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SQLITE_PATH = os.path.join(BASE_DIR, "connect_us.db")


class DBConnection:
    """Thin wrapper so MySQL and SQLite share the same query interface."""

    def __init__(self, conn, is_sqlite=False):
        self.conn = conn
        self.is_sqlite = is_sqlite
        self._transaction_active = False

    @contextmanager
    def transaction(self):
        if self._transaction_active:
            raise RuntimeError("Nested database transactions are not supported.")
        self._transaction_active = True
        started = False
        try:
            if self.is_sqlite:
                self.conn.execute("BEGIN")
            else:
                self.conn.start_transaction()
            started = True
            yield self
            self.conn.commit()
        except BaseException:
            if started:
                self.conn.rollback()
            raise
        finally:
            self._transaction_active = False

    def _prepare_sql(self, sql):
        if self.is_sqlite:
            return sql.replace("%s", "?")
        return sql

    def fetch_all(self, sql, params=()):
        sql = self._prepare_sql(sql)
        if self.is_sqlite:
            cur = self.conn.execute(sql, params)
            return [dict(row) for row in cur.fetchall()]
        cur = self.conn.cursor(dictionary=True)
        cur.execute(sql, params)
        rows = cur.fetchall()
        cur.close()
        return rows

    def fetch_one(self, sql, params=()):
        sql = self._prepare_sql(sql)
        if self.is_sqlite:
            cur = self.conn.execute(sql, params)
            row = cur.fetchone()
            return dict(row) if row else None
        cur = self.conn.cursor(dictionary=True)
        cur.execute(sql, params)
        row = cur.fetchone()
        cur.close()
        return row

    def execute(self, sql, params=()):
        sql = self._prepare_sql(sql)
        if self.is_sqlite:
            params = tuple(
                format(value, "f") if isinstance(value, Decimal) else value
                for value in params
            )
            cur = self.conn.execute(sql, params)
            if not self._transaction_active:
                self.conn.commit()
            return cur.lastrowid
        cur = self.conn.cursor()
        cur.execute(sql, params)
        if not self._transaction_active:
            self.conn.commit()
        last_id = cur.lastrowid
        cur.close()
        return last_id

    def close(self):
        self.conn.close()


def is_unique_constraint_error(error):
    if isinstance(error, sqlite3.IntegrityError):
        return "unique constraint failed" in str(error).lower()
    return (
        getattr(error, "errno", None) == 1062
        or "duplicate entry" in str(error).lower()
    )


def _init_sqlite_tables(conn):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            is_verified INTEGER NOT NULL DEFAULT 0,
            verification_code TEXT,
            verification_expires_at TEXT,
            verification_attempts INTEGER NOT NULL DEFAULT 0,
            account_status TEXT NOT NULL DEFAULT 'active',
            family_id INTEGER,
            role TEXT NOT NULL DEFAULT 'Member',
            relation TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            date_of_birth TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS families (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            city TEXT DEFAULT '',
            invite_code TEXT NOT NULL UNIQUE,
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS emergency_profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            blood_group TEXT NOT NULL,
            allergies TEXT DEFAULT '',
            medications TEXT DEFAULT '',
            medical_conditions TEXT DEFAULT '',
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS emergency_contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            profile_id INTEGER NOT NULL REFERENCES emergency_profiles(id) ON DELETE CASCADE,
            contact_name TEXT NOT NULL,
            contact_phone TEXT NOT NULL,
            relationship TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            assigned_to INTEGER,
            assigned_name TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            priority TEXT NOT NULL DEFAULT 'Medium',
            category TEXT DEFAULT 'Household',
            due_date TEXT,
            maintenance_id INTEGER REFERENCES maintenance_records(id) ON DELETE SET NULL,
            document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
            is_auto_generated INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS purchase_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            item_name TEXT NOT NULL,
            product_url TEXT DEFAULT '',
            estimated_price REAL,
            quantity INTEGER NOT NULL DEFAULT 1,
            priority TEXT NOT NULL DEFAULT 'Medium',
            notes TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Requested',
            requested_by INTEGER NOT NULL,
            requested_by_name TEXT NOT NULL,
            reviewed_by_name TEXT DEFAULT '',
            rejection_reason TEXT DEFAULT '',
            tracking_note TEXT DEFAULT '',
            expected_delivery TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Other',
            owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            issue_date TEXT,
            expiry_date TEXT,
            cloud_link TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS appliances (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            brand_model TEXT DEFAULT '',
            purchase_date TEXT,
            warranty_end_date TEXT,
            amc_end_date TEXT,
            next_service_date TEXT,
            service_interval_days INTEGER,
            technician_name TEXT DEFAULT '',
            technician_phone TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS maintenance_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            appliance_id INTEGER NOT NULL,
            maintenance_type TEXT NOT NULL DEFAULT 'Scheduled',
            source TEXT NOT NULL DEFAULT 'manual',
            maintenance_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Scheduled',
            reminder_dismissed INTEGER NOT NULL DEFAULT 0,
            completion_date TEXT,
            cost REAL,
            service_provider TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE RESTRICT
        );

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            event_type TEXT NOT NULL DEFAULT 'Other',
            description TEXT DEFAULT '',
            event_date TEXT NOT NULL,
            event_time TEXT DEFAULT '',
            location TEXT DEFAULT '',
            is_recurring_yearly INTEGER NOT NULL DEFAULT 0,
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """
    )
    conn.commit()
    _ensure_sqlite_maintenance_schema(conn)


def _ensure_sqlite_maintenance_schema(conn):
    """Apply and validate only the additive maintenance relationship for SQLite."""
    maintenance_columns = {
        row["name"]: row for row in conn.execute("PRAGMA table_info(maintenance_records)")
    }
    if "reminder_dismissed" not in maintenance_columns:
        conn.execute(
            "ALTER TABLE maintenance_records ADD COLUMN "
            "reminder_dismissed INTEGER NOT NULL DEFAULT 0"
        )
        maintenance_columns = {
            row["name"]: row
            for row in conn.execute("PRAGMA table_info(maintenance_records)")
        }
    expected_maintenance_columns = {
        "id": "INTEGER",
        "appliance_id": "INTEGER",
        "maintenance_type": "TEXT",
        "source": "TEXT",
        "maintenance_date": "TEXT",
        "status": "TEXT",
        "reminder_dismissed": "INTEGER",
        "completion_date": "TEXT",
        "cost": "REAL",
        "service_provider": "TEXT",
        "notes": "TEXT",
        "created_by": "INTEGER",
        "created_at": "TEXT",
        "updated_at": "TEXT",
    }
    for column, expected_type in expected_maintenance_columns.items():
        actual = maintenance_columns.get(column)
        if not actual or actual["type"].upper() != expected_type:
            raise RuntimeError(
                f"SQLite maintenance_records has an incompatible or missing {column} column."
            )
    primary_key_columns = [
        row["name"] for row in maintenance_columns.values() if row["pk"]
    ]
    if primary_key_columns != ["id"]:
        raise RuntimeError(
            "SQLite maintenance_records.id must be a primary key and the only primary-key column."
        )
    if maintenance_columns["appliance_id"]["notnull"] != 1:
        raise RuntimeError("SQLite maintenance_records.appliance_id must be NOT NULL.")
    if maintenance_columns["maintenance_date"]["notnull"] != 1:
        raise RuntimeError("SQLite maintenance_records.maintenance_date must be NOT NULL.")
    if (
        maintenance_columns["reminder_dismissed"]["notnull"] != 1
        or maintenance_columns["reminder_dismissed"]["dflt_value"] not in ("0", "(0)")
    ):
        raise RuntimeError(
            "SQLite maintenance_records.reminder_dismissed must be NOT NULL with a default of 0."
        )

    maintenance_forekeys = conn.execute(
        "PRAGMA foreign_key_list(maintenance_records)"
    ).fetchall()
    if not any(
        row["table"] == "appliances"
        and row["from"] == "appliance_id"
        and row["to"] == "id"
        and row["on_delete"].upper() == "RESTRICT"
        for row in maintenance_forekeys
    ):
        raise RuntimeError(
            "SQLite maintenance_records must reference appliances.id with ON DELETE RESTRICT."
        )

    task_columns = {
        row["name"]: row for row in conn.execute("PRAGMA table_info(tasks)")
    }
    maintenance_id_column = task_columns.get("maintenance_id")
    if not maintenance_id_column:
        conn.execute(
            "ALTER TABLE tasks ADD COLUMN maintenance_id INTEGER "
            "REFERENCES maintenance_records(id) ON DELETE SET NULL"
        )
    elif (
        maintenance_id_column["type"].upper() != "INTEGER"
        or maintenance_id_column["notnull"] != 0
    ):
        raise RuntimeError("SQLite tasks.maintenance_id must be a nullable INTEGER.")

    task_forekeys = conn.execute("PRAGMA foreign_key_list(tasks)").fetchall()
    if not any(
        row["table"] == "maintenance_records"
        and row["from"] == "maintenance_id"
        and row["to"] == "id"
        and row["on_delete"].upper() == "SET NULL"
        for row in task_forekeys
    ):
        raise RuntimeError(
            "SQLite tasks.maintenance_id must reference maintenance_records.id "
            "with ON DELETE SET NULL."
        )

    orphan_maintenance = conn.execute(
        """
        SELECT 1
        FROM maintenance_records mr
        LEFT JOIN appliances a ON a.id = mr.appliance_id
        WHERE a.id IS NULL
        LIMIT 1
        """
    ).fetchone()
    if orphan_maintenance:
        raise RuntimeError(
            "SQLite maintenance_records contains appliance references that do not exist."
        )
    orphan_tasks = conn.execute(
        """
        SELECT 1
        FROM tasks t
        LEFT JOIN maintenance_records mr ON mr.id = t.maintenance_id
        WHERE t.maintenance_id IS NOT NULL AND mr.id IS NULL
        LIMIT 1
        """
    ).fetchone()
    if orphan_tasks:
        raise RuntimeError(
            "SQLite tasks contains maintenance references that do not exist."
        )

    duplicate_schedules = conn.execute(
        """
        SELECT 1
        FROM maintenance_records
        GROUP BY appliance_id, maintenance_date, maintenance_type
        HAVING COUNT(*) > 1
        LIMIT 1
        """
    ).fetchone()
    if duplicate_schedules:
        raise RuntimeError(
            "SQLite maintenance_records contains duplicate schedule keys; "
            "the unique schedule index cannot be created safely."
        )
    duplicate_task_links = conn.execute(
        """
        SELECT 1 FROM tasks
        WHERE maintenance_id IS NOT NULL
        GROUP BY maintenance_id
        HAVING COUNT(*) > 1
        LIMIT 1
        """
    ).fetchone()
    if duplicate_task_links:
        raise RuntimeError(
            "SQLite tasks contains duplicate maintenance_id links; "
            "the unique task index cannot be created safely."
        )

    required_indexes = (
        (
            "maintenance_records",
            "uq_maintenance_records_schedule",
            ("appliance_id", "maintenance_date", "maintenance_type"),
        ),
        ("tasks", "uq_tasks_maintenance_id", ("maintenance_id",)),
    )
    for table, index_name, expected_columns in required_indexes:
        indexes = {
            row["name"]: row for row in conn.execute(f"PRAGMA index_list({table})")
        }
        existing_index = indexes.get(index_name)
        if existing_index:
            actual_columns = tuple(
                row["name"]
                for row in conn.execute(f"PRAGMA index_info({index_name})")
            )
            if existing_index["unique"] != 1 or actual_columns != expected_columns:
                raise RuntimeError(
                    f"SQLite index {index_name} exists with an incompatible definition."
                )
        elif table == "maintenance_records":
            conn.execute(
                "CREATE UNIQUE INDEX uq_maintenance_records_schedule "
                "ON maintenance_records "
                "(appliance_id, maintenance_date, maintenance_type)"
            )
        else:
            conn.execute(
                "CREATE UNIQUE INDEX uq_tasks_maintenance_id ON tasks (maintenance_id)"
            )
    conn.commit()


def get_db():
    """Return a database connection (uses MySQL if configured, otherwise local SQLite)."""
    engine = os.getenv("DB_ENGINE", "auto").lower()

    if engine in ("mysql", "auto"):
        try:
            import mysql.connector

            mysql_conn = mysql.connector.connect(
                host=os.getenv("DB_HOST", "localhost"),
                port=int(os.getenv("DB_PORT", 3306)),
                user=os.getenv("DB_USER", "root"),
                password=os.getenv("DB_PASSWORD", ""),
                database=os.getenv("DB_NAME", "connect_us"),
                connection_timeout=3,
            )
            return DBConnection(mysql_conn, is_sqlite=False)
        except Exception:
            if engine == "mysql":
                raise

    sqlite_conn = sqlite3.connect(SQLITE_PATH)
    sqlite_conn.row_factory = sqlite3.Row
    sqlite_conn.execute("PRAGMA foreign_keys = ON")
    try:
        _init_sqlite_tables(sqlite_conn)
    except Exception:
        sqlite_conn.close()
        raise
    return DBConnection(sqlite_conn, is_sqlite=True)
