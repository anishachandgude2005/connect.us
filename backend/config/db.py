import os
import sqlite3
from contextlib import contextmanager
from decimal import Decimal
from dotenv import load_dotenv

load_dotenv()

try:
    from mysql.connector.errors import IntegrityError as MySQLIntegrityError
except (ModuleNotFoundError, AttributeError):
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

        CREATE TABLE IF NOT EXISTS account_setup_tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TEXT NOT NULL,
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
            assigned_to INTEGER NOT NULL REFERENCES users(id),
            -- NULL for tasks the app creates itself (is_auto_generated).
            created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            priority TEXT NOT NULL DEFAULT 'Medium',
            due_date TEXT,
            completed_at TEXT,
            -- Who marked it done: the assignee, an admin, or the admin who recorded its maintenance visit.
            completed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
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
            priority TEXT NOT NULL DEFAULT 'Medium',
            notes TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Pending',
            requested_by INTEGER NOT NULL REFERENCES users(id),
            handled_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
            handled_at TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_purchase_requests_family_status
            ON purchase_requests (family_id, status);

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
            serial_number TEXT DEFAULT '',
            purchase_date TEXT,
            warranty_end_date TEXT,
            amc_start_date TEXT,
            amc_end_date TEXT,
            notes TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS maintenance_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            appliance_id INTEGER NOT NULL REFERENCES appliances(id) ON DELETE CASCADE,
            maintenance_type TEXT NOT NULL,
            maintenance_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Scheduled',
            completion_date TEXT,
            cost REAL,
            service_provider TEXT DEFAULT '',
            contact_number TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_maintenance_records_appliance
            ON maintenance_records (appliance_id, maintenance_date);

        -- A maintenance record has at most one task over its life.
        CREATE UNIQUE INDEX IF NOT EXISTS uq_tasks_maintenance_id ON tasks (maintenance_id);

        CREATE INDEX IF NOT EXISTS idx_tasks_family_due ON tasks (family_id, due_date);

        CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            event_type TEXT NOT NULL DEFAULT 'Other',
            description TEXT DEFAULT '',
            event_date TEXT NOT NULL,
            -- 'HH:MM', or NULL for an all-day event.
            event_time TEXT,
            location TEXT DEFAULT '',
            is_recurring_yearly INTEGER NOT NULL DEFAULT 0,
            related_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_by INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_events_family_date ON events (family_id, event_date);

        CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            notification_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Unread',
            -- The id of the record notification_type names; no FK, as it can point at several tables.
            reference_id INTEGER,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            read_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_notifications_user_status ON notifications (user_id, status);

        CREATE TABLE IF NOT EXISTS email_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            alert_type TEXT NOT NULL,
            delivery_status TEXT NOT NULL DEFAULT 'pending',
            -- When the last attempt went out; a retry of a failed alert updates this row.
            sent_at TEXT,
            UNIQUE (task_id, user_id, alert_type)
        );
        """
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
