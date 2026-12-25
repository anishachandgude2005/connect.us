import sqlite3
import unittest
from datetime import date, timedelta
from unittest.mock import patch

from flask import Flask

from config.db import DBConnection, _init_sqlite_tables
from config.errors import register_error_handlers
from models import document_model, maintenance_model
from models.event_model import next_occurrence, occurrences_between
from routes.calendar_routes import calendar_bp
from routes.event_routes import events_bp

ADMIN, MEMBER_ONE, MEMBER_TWO, OUTSIDER = 1, 2, 3, 4
FAMILY, OTHER_FAMILY = 10, 20


def days_from_today(days):
    return (date.today() + timedelta(days=days)).isoformat()


class KeepOpenDBConnection(DBConnection):
    def close(self):
        pass


class CalendarRouteTests(unittest.TestCase):
    def setUp(self):
        connection = sqlite3.connect(":memory:")
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys = ON")
        _init_sqlite_tables(connection)
        self.db = KeepOpenDBConnection(connection, is_sqlite=True)
        self._seed_family(FAMILY, [
            (ADMIN, "Admin", "Family admin"),
            (MEMBER_ONE, "Member One", "Member"),
            (MEMBER_TWO, "Member Two", "Member"),
        ])
        self._seed_family(OTHER_FAMILY, [(OUTSIDER, "Outsider", "Family admin")])

        self.app = Flask(__name__)
        register_error_handlers(self.app)
        self.app.register_blueprint(events_bp)
        self.app.register_blueprint(calendar_bp)
        self.client = self.app.test_client()
        self.active_user_id = None
        self.patches = [
            patch("config.auth_utils.verify_token", side_effect=self._verify_token),
            patch(
                "models.user_model.find_user_by_id",
                side_effect=lambda user_id: self.db.fetch_one("SELECT * FROM users WHERE id = %s", (user_id,)),
            ),
            patch("models.event_model.get_db", return_value=self.db),
            patch("models.calendar_model.get_db", return_value=self.db),
            patch("models.document_model.get_db", return_value=self.db),
            patch("models.maintenance_model.get_db", return_value=self.db),
        ]
        for patcher in self.patches:
            patcher.start()
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        for patcher in reversed(self.patches):
            patcher.stop()
        self.db.conn.close()

    def _seed_family(self, family_id, members):
        self.db.execute(
            "INSERT INTO families (id, name, invite_code, created_by) VALUES (%s, %s, %s, %s)",
            (family_id, f"Family {family_id}", f"FAM-{family_id}", members[0][0]),
        )
        for user_id, name, role in members:
            self.db.execute(
                "INSERT INTO users (id, full_name, email, password_hash, family_id, role) VALUES (%s, %s, %s, %s, %s, %s)",
                (user_id, name, f"user{user_id}@example.com", "unused", family_id, role),
            )

    def _verify_token(self, token):
        return self.active_user_id if token == "test-token" else None

    def request_as(self, user_id, method, path, *, json=None, authenticated=True):
        self.active_user_id = user_id
        headers = {"Authorization": "Bearer test-token"} if authenticated else {}
        return self.client.open(method=method, path=path, json=json, headers=headers)

    def add_event(self, user_id=ADMIN, **fields):
        body = {"title": "Family dinner", "event_date": days_from_today(3), **fields}
        response = self.request_as(user_id, "POST", "/api/events", json=body)
        self.assertEqual(response.status_code, 201, response.get_json())
        return response.get_json()["event"]

    def add_task(self, title, due_in, *, assigned_to=MEMBER_ONE, created_by=ADMIN, status="Pending"):
        return self.db.execute(
            "INSERT INTO tasks (family_id, title, assigned_to, created_by, status, due_date) VALUES (%s, %s, %s, %s, %s, %s)",
            (FAMILY, title, assigned_to, created_by, status, days_from_today(due_in)),
        )

    def add_appliance(self, name, **dates):
        columns = ", ".join(["family_id", "name", "created_by", *dates])
        placeholders = ", ".join(["%s"] * (3 + len(dates)))
        return self.db.execute(
            f"INSERT INTO appliances ({columns}) VALUES ({placeholders})",
            (FAMILY, name, ADMIN, *(days_from_today(offset) for offset in dates.values())),
        )

    def add_visit(self, appliance_id, due_in):
        return maintenance_model.create_maintenance_record(
            FAMILY,
            appliance_id,
            ADMIN,
            {
                "maintenance_type": "Routine service",
                "maintenance_date": days_from_today(due_in),
                "service_provider": "CoolCare",
                "contact_number": "",
                "cost": None,
                "notes": "",
                "status": "Scheduled",
                "completion_date": None,
            },
        )

    def calendar(self, user_id=ADMIN, start=0, end=40):
        response = self.request_as(
            user_id, "GET", f"/api/calendar?from={days_from_today(start)}&to={days_from_today(end)}"
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        return response.get_json()["items"]

    # ---- Events

    def test_admin_adds_edits_and_deletes_events(self):
        event = self.add_event(
            title="  Grandma's birthday  ",
            event_type="Birthday",
            event_date="1950-03-14",
            event_time="19:30",
            location="Home",
            description="Cake from the usual bakery",
            is_recurring_yearly=True,
            related_user_id=MEMBER_ONE,
        )
        self.assertEqual(
            {key: event[key] for key in ("title", "event_type", "event_date", "event_time", "location", "is_recurring_yearly")},
            {
                "title": "Grandma's birthday",
                "event_type": "Birthday",
                "event_date": "1950-03-14",
                "event_time": "19:30",
                "location": "Home",
                "is_recurring_yearly": True,
            },
        )
        self.assertEqual((event["related_user_name"], event["created_by_name"]), ("Member One", "Admin"))

        # PUT replaces every field: what's left out is cleared.
        response = self.request_as(
            ADMIN, "PUT", f"/api/events/{event['id']}", json={"title": "Picnic", "event_date": days_from_today(9)}
        )
        self.assertEqual(response.status_code, 200, response.get_json())
        edited = response.get_json()["event"]
        self.assertEqual(
            (edited["event_type"], edited["event_time"], edited["location"], edited["is_recurring_yearly"], edited["related_user_id"]),
            ("Other", None, "", False, None),
        )

        self.assertEqual(self.request_as(ADMIN, "DELETE", f"/api/events/{event['id']}").status_code, 200)
        self.assertEqual(self.request_as(ADMIN, "DELETE", f"/api/events/{event['id']}").status_code, 404)

    def test_event_details_are_validated(self):
        cases = (
            ({"title": " "}, "Event title is required."),
            ({"event_date": None}, "Event date is required."),
            ({"event_date": "2026-02-30"}, "Event date must be a valid date (YYYY-MM-DD)."),
            ({"event_type": "Picnic"}, "Event type must be one of"),
            ({"event_time": "7pm"}, "Event time must be a valid time (HH:MM)."),
            ({"event_time": "24:00"}, "Event time must be a valid time (HH:MM)."),
            ({"is_recurring_yearly": "yes"}, "Repeat yearly must be true or false."),
            ({"related_user_id": OUTSIDER}, "Choose someone from your family."),
            ({"description": "x" * 1001}, "Description must be 1000 characters or fewer."),
        )
        for changes, message in cases:
            with self.subTest(changes=changes):
                body = {"title": "Dinner", "event_date": days_from_today(1), **changes}
                response = self.request_as(ADMIN, "POST", "/api/events", json=body)
                self.assertEqual(response.status_code, 400)
                self.assertIn(message, response.get_json()["error"])

    def test_members_see_events_but_only_admins_change_them(self):
        event = self.add_event()
        self.assertEqual(self.request_as(MEMBER_ONE, "GET", "/api/events").status_code, 200)
        for method, path in (("POST", "/api/events"), ("PUT", f"/api/events/{event['id']}"), ("DELETE", f"/api/events/{event['id']}")):
            with self.subTest(method=method):
                response = self.request_as(MEMBER_ONE, method, path, json={"title": "Mine", "event_date": days_from_today(1)})
                self.assertEqual(response.status_code, 403)

    def test_events_of_another_family_are_not_found(self):
        event = self.add_event()
        body = {"title": "Taken over", "event_date": days_from_today(1)}
        self.assertEqual(self.request_as(OUTSIDER, "PUT", f"/api/events/{event['id']}", json=body).status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "DELETE", f"/api/events/{event['id']}").status_code, 404)
        self.assertEqual(self.request_as(OUTSIDER, "GET", "/api/events").get_json()["events"], [])

    def test_event_list_puts_upcoming_events_first(self):
        past = self.add_event(title="Last week's party", event_date=days_from_today(-7))
        soon = self.add_event(title="Dinner", event_date=days_from_today(2))
        yearly = self.add_event(title="Anniversary", event_date=days_from_today(-1), is_recurring_yearly=True)
        events = self.request_as(MEMBER_ONE, "GET", "/api/events").get_json()["events"]
        self.assertEqual([event["id"] for event in events], [soon["id"], yearly["id"], past["id"]])
        self.assertEqual(events[0]["days_until"], 2)
        self.assertTrue(events[2]["is_past"])
        self.assertGreater(events[1]["days_until"], 300)

    def test_yearly_events_repeat_from_their_first_date(self):
        leap_day = "2024-02-29"
        self.assertEqual(
            occurrences_between(leap_day, True, date(2023, 1, 1), date(2028, 12, 31)),
            [date(2024, 2, 29), date(2025, 2, 28), date(2026, 2, 28), date(2027, 2, 28), date(2028, 2, 29)],
        )
        self.assertEqual(occurrences_between("2027-06-10", True, date(2026, 1, 1), date(2026, 12, 31)), [])
        self.assertEqual(occurrences_between("2026-06-10", False, date(2027, 1, 1), date(2027, 12, 31)), [])
        self.assertEqual(next_occurrence("2030-01-05", True, today=date(2026, 12, 25)), date(2030, 1, 5))
        self.assertEqual(next_occurrence("2000-01-05", True, today=date(2026, 12, 25)), date(2027, 1, 5))

    # ---- Calendar feed

    def test_calendar_combines_every_source_in_day_order(self):
        self.add_event(title="Family dinner", event_date=days_from_today(3), event_time="19:00")
        self.add_event(title="Diwali", event_type="Festival", event_date=days_from_today(3))
        birthday_day = date.today() + timedelta(days=5)
        self.add_event(title="Ravi's birthday", event_type="Birthday", event_date=f"2000-{birthday_day:%m-%d}", is_recurring_yearly=True)
        task_id = self.add_task("Pay bills", 3)
        self.add_task("Already paid", 4, status="Completed")
        self.add_task("Far off", 60)
        document = document_model.create_document(
            FAMILY,
            ADMIN,
            {
                "title": "Passport",
                "category": "Passport",
                "owner_id": MEMBER_TWO,
                "issue_date": None,
                "expiry_date": days_from_today(10),
                "cloud_link": None,
                "notes": None,
            },
        )
        fridge = self.add_appliance("Fridge", warranty_end_date=12, amc_end_date=50)
        self.add_appliance("AC", amc_end_date=12)
        visit = self.add_visit(fridge, 20)
        cancelled = self.add_visit(fridge, 21)
        maintenance_model.cancel_maintenance_record(FAMILY, cancelled["id"])

        items = self.calendar()
        self.assertEqual(
            [(item["type"], item["date"], item["title"]) for item in items],
            [
                ("event", days_from_today(3), "Diwali"),
                ("event", days_from_today(3), "Family dinner"),
                ("task", days_from_today(3), "Pay bills"),
                ("event", days_from_today(5), "Ravi's birthday"),
                # The passport's and the visit's automatic tasks don't repeat their dates.
                ("document", days_from_today(10), "Passport expires"),
                ("appliance", days_from_today(12), "AC AMC ends"),
                ("appliance", days_from_today(12), "Fridge warranty ends"),
                ("maintenance", days_from_today(20), "Service Fridge"),
            ],
        )
        by_title = {item["title"]: item for item in items}
        self.assertEqual(by_title["Pay bills"]["reference_id"], task_id)
        self.assertEqual(by_title["Pay bills"]["details"]["assigned_name"], "Member One")
        self.assertEqual(by_title["Family dinner"]["details"]["event_time"], "19:00")
        self.assertEqual(by_title["Ravi's birthday"]["details"]["event_date"], f"2000-{birthday_day:%m-%d}")
        self.assertEqual(by_title["Passport expires"]["reference_id"], document["id"])
        self.assertEqual(by_title["Passport expires"]["details"]["name"], "Passport")
        self.assertEqual(by_title["Fridge warranty ends"]["details"], {"name": "Fridge", "cover": "warranty"})
        self.assertEqual(by_title["Service Fridge"]["reference_id"], visit["id"])
        self.assertEqual(by_title["Service Fridge"]["details"]["appliance_id"], fridge)

    def test_members_see_only_the_tasks_they_do_or_added(self):
        self.add_task("Mine from the admin", 2, assigned_to=MEMBER_ONE)
        self.add_task("Added for myself", 3, assigned_to=MEMBER_ONE, created_by=MEMBER_ONE)
        self.add_task("Someone else's", 4, assigned_to=MEMBER_TWO)
        self.add_event(title="Family dinner", event_date=days_from_today(5))

        titles = [item["title"] for item in self.calendar(MEMBER_ONE)]
        self.assertEqual(titles, ["Mine from the admin", "Added for myself", "Family dinner"])
        self.assertIn("Someone else's", [item["title"] for item in self.calendar(ADMIN)])
        self.assertEqual(self.calendar(OUTSIDER), [])

    def test_calendar_range_is_validated(self):
        cases = (
            ("", "From date is required."),
            (f"?from={days_from_today(0)}", "To date is required."),
            (f"?from={days_from_today(5)}&to={days_from_today(1)}", "To date must be on or after the from date."),
            (f"?from={days_from_today(0)}&to={days_from_today(366)}", "Choose a range of 366 days or fewer."),
            ("?from=soon&to=later", "From date must be a valid date (YYYY-MM-DD)."),
        )
        for query, message in cases:
            with self.subTest(query=query):
                response = self.request_as(ADMIN, "GET", f"/api/calendar{query}")
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.get_json()["error"], message)
        self.assertEqual(self.calendar(ADMIN, start=0, end=0), [])

    def test_unauthenticated_requests_receive_401(self):
        for method, path in (("GET", "/api/calendar?from=2026-01-01&to=2026-01-31"), ("GET", "/api/events"), ("POST", "/api/events")):
            with self.subTest(method=method, path=path):
                self.assertEqual(self.request_as(ADMIN, method, path, authenticated=False).status_code, 401)


if __name__ == "__main__":
    unittest.main()
