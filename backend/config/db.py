import os
import sqlite3
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SQLITE_PATH = os.path.join(BASE_DIR, "connect_us.db")


class DBConnection:
    """Thin wrapper so MySQL and SQLite share the same query interface."""

    def __init__(self, conn, is_sqlite=False):
        self.conn = conn
        self.is_sqlite = is_sqlite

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
            cur = self.conn.execute(sql, params)
            self.conn.commit()
            return cur.lastrowid
        cur = self.conn.cursor()
        cur.execute(sql, params)
        self.conn.commit()
        last_id = cur.lastrowid
        cur.close()
        return last_id

    def close(self):
        self.conn.close()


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

        CREATE TABLE IF NOT EXISTS family_invitations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            email TEXT NOT NULL,
            invited_by INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS emergency_profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            family_id INTEGER NOT NULL,
            user_id INTEGER,
            member_name TEXT NOT NULL,
            relation TEXT DEFAULT '',
            blood_group TEXT NOT NULL,
            allergies TEXT DEFAULT '',
            medications TEXT DEFAULT '',
            medical_conditions TEXT DEFAULT '',
            emergency_contact_name TEXT NOT NULL,
            emergency_contact_relation TEXT DEFAULT '',
            emergency_contact_phone TEXT NOT NULL,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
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
            owner_id INTEGER,
            owner_name TEXT DEFAULT '',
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
    _init_sqlite_tables(sqlite_conn)
    return DBConnection(sqlite_conn, is_sqlite=True)
