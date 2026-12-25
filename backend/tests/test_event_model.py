import sqlite3
import unittest
from datetime import date
from unittest.mock import patch

from config.db import DBConnection
from models import event_model


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class EventModelTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute(
            """
            CREATE TABLE events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                family_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                event_type TEXT NOT NULL,
                description TEXT,
                event_date TEXT NOT NULL,
                event_time TEXT,
                location TEXT,
                is_recurring_yearly INTEGER NOT NULL DEFAULT 0,
                created_by INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self.patcher = patch("models.event_model.get_db", return_value=self.db)
        self.patcher.start()

    def tearDown(self):
        self.patcher.stop()
        self.db.conn.close()

    def add_event(self, family_id, title, event_date="2026-12-24"):
        return event_model.create_event(
            family_id,
            7,
            {
                "title": title,
                "event_type": "Family Function",
                "event_date": event_date,
            },
        )

    def test_event_crud_is_scoped_to_the_requested_family(self):
        family_event = self.add_event(3, "Family dinner")
        other_event = self.add_event(4, "Other family dinner")

        self.assertEqual(
            [event["id"] for event in event_model.list_events(3)],
            [family_event["id"]],
        )
        self.assertIsNone(
            event_model.update_event(3, other_event["id"], {"title": "Changed"})
        )
        self.assertFalse(event_model.delete_event(3, other_event["id"]))

        updated = event_model.update_event(
            3,
            family_event["id"],
            {"title": "Updated dinner", "event_date": "2026-12-25"},
        )
        self.assertEqual(updated["title"], "Updated dinner")
        self.assertEqual(updated["event_date"], "2026-12-25")
        self.assertTrue(event_model.delete_event(3, family_event["id"]))
        self.assertEqual(event_model.list_events(3), [])
        self.assertEqual(
            [event["id"] for event in event_model.list_events(4)],
            [other_event["id"]],
        )

    def test_enrichment_normalizes_database_date_values_to_iso(self):
        event = event_model._enrich_event(
            {
                "event_date": date(2027, 2, 24),
                "is_recurring_yearly": 0,
            }
        )

        self.assertEqual(event["event_date"], "2027-02-24")


if __name__ == "__main__":
    unittest.main()
