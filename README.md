# Connect.us

**A Centralized Family Coordination & Household Management Platform**

---

## Overview

**Connect.us** is a centralized family coordination platform designed to help family members organize critical household information, share responsibilities transparently, and stay ahead of important deadlines through automated task generation and proactive email alerts.

Instead of relying on memory, physical notebooks, or scattered chat messages, Connect.us brings together emergency medical profiles, document expiry tracking, appliance maintenance, purchase requests, and family calendars into one unified workspace.

---

## Problem Statement

In many households, vital information and day-to-day responsibilities are fragmented across different people, apps, and physical records. As a result:

- Important document renewals (passports, insurance policies, ID cards) are missed.
- Home appliance servicing and Annual Maintenance Contracts (AMCs) are forgotten.
- Household purchase requests get lost in chat threads without clear approval or delivery status.
- Family members lack visibility into who is responsible for which task.
- Critical medical/emergency information is not readily accessible when needed most.

Connect.us solves this by acting as a single digital hub for the entire family, automating repetitive tracking and proactively alerting the responsible member before deadlines arrive.

---

## Objectives

### Main Objective

Develop a centralized family coordination platform that enables family members to organize essential household data, coordinate shared responsibilities, and receive timely, automated deadline alerts.

### Specific Objectives

1. **Centralize Family Information** — Provide a shared platform where family members can create profiles and maintain important household records in one place.
2. **Provide an Emergency Information (ICE) Hub** — Store critical details such as blood type, allergies, regular medications, and emergency contacts for rapid access during emergencies.
3. **Prevent Document Expiry Issues** — Record important documents, expiry dates, owners, and secure external storage links while triggering timely renewal reminders.
4. **Manage Household Appliances & Maintenance** — Track appliances, warranty periods, AMC details, maintenance schedules, and service-provider contacts.
5. **Simplify Household Purchasing** — Offer a shared purchase board where members submit product links and track items from request through delivery.
6. **Automate Family Tasks & Events** — Automatically generate actionable tasks from document expiry and appliance maintenance schedules while maintaining birthdays, festivals, and family events.
7. **Improve Responsibility Management** — Assign tasks to specific family members so ownership and accountability are always clear.
8. **Provide Proactive Alerts** — Send automated email alerts at key intervals (**30, 15, and 7 days** before a deadline) rather than relying solely on users checking the app.
9. **Provide a Unified Dashboard** — Present pending tasks, upcoming deadlines, active purchase requests, maintenance schedules, and family events in one view.
10. **Reduce Dependency on Manual Reminders** — Replace scattered reminders, notebooks, and chat follow-ups with automated tracking.

---

## Core Modules

### Module 1: User Identity & Emergency Profiles
Handles family creation, member registration, and shared member profiles. Users can create or join a family and participate as equal contributors without restrictive corporate-style permission hierarchies. Profiles also serve as an **ICE (In Case of Emergency) Hub**, storing critical static details such as:
- Blood type
- Allergies
- Regular medications
- Emergency contacts

### Module 2: Document Vault & Expiry Engine
Tracks important family documents such as passports, insurance policies, and identity cards. Rather than storing sensitive files locally, users record document metadata, owners, expiry dates, and **secure external cloud storage links** (e.g., Google Drive). The expiry engine continuously monitors expiration timelines and automatically triggers the Task Engine to assign renewal responsibilities to the document owner as deadlines approach.

### Module 3: Home Appliances & Maintenance
Manages household assets, servicing schedules, and technician details. Family members can log appliances along with:
- Warranty end dates
- AMC (Annual Maintenance Contract) schedules
- Regular maintenance intervals
- Service-provider / technician contacts

When an AMC renewal or scheduled service approaches, this module automatically generates a maintenance request in the Task Engine.

### Module 4: Purchase Request Board
Provides a structured, shared board for household online purchases instead of an unstructured shopping list. Any family member can submit product URLs (e.g., Amazon, Flipkart) with priority levels. The designated household buyer can review requests and update item statuses through a clear lifecycle:

`Requested → Approved → Ordered → Delivered`

### Module 5: Automated Calendar & Task Engine
Unifies family events, chores, and deadline-driven action items while minimizing manual entry:
- Automatically populates member birthdays from **Module 1** and standard festivals from static datasets.
- Integrates directly with **Module 2** and **Module 3** to auto-generate and assign renewal or servicing tasks.
- Tracks task progress from pending to completed.

### Module 6: Central Dashboard & Outbound Alerts
Delivers a consolidated front-page overview of pending tasks, active purchase requests, maintenance activities, and upcoming family events. Because family members may not open the application daily, this module incorporates an **outbound email alert engine** that proactively notifies assigned members when critical deadlines (document expirations, AMC renewals, or service dates) are **30, 15, and 7 days** away.

---

## How the Modules Work Together

```text
[Module 1: Profiles & ICE] ──(Birthdays)──────────────────┐
                                                          ▼
[Module 2: Document Vault] ──(Expiry Triggers)───► [Module 5: Calendar & Task Engine]
                                                          ▲         │
[Module 3: Appliances & AMC] ─(Service Triggers)──────────┘         │
                                                                    ▼
[Module 4: Purchase Board] ──────────────────────► [Module 6: Dashboard & Email Alerts]
                                                    (30 / 15 / 7-day reminders)
```

---

## Expected Outcomes

Connect.us is designed to deliver a reliable, transparent household management experience with the following outcomes:

- Fewer missed document and insurance renewals
- Timely appliance servicing and AMC renewals
- Clear visibility into household task ownership
- Stronger coordination and shared accountability across family members
- Organized, trackable household purchasing workflows
- Instant access to emergency medical and contact information
- Reduced reliance on manual reminders and scattered messaging apps
- Proactive email notifications before critical deadlines
- A single digital home for managing essential family activities

---

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite, HTML, CSS, JavaScript |
| Backend | Python, Flask, Flask-CORS, python-dotenv |
| Database | MySQL (`mysql-connector-python`) |
| Version Control | Git & GitHub |

---

## Project Structure

```text
connect.us/
├── backend/
│   ├── config/             # App and database configuration
│   ├── models/             # Data models
│   ├── routes/             # API route blueprints
│   ├── app.py              # Flask application entry point
│   └── requirements.txt    # Python dependencies
├── database/               # Database schema and scripts (in progress)
├── frontend/
│   ├── public/             # Static public assets
│   ├── src/
│   │   ├── assets/         # Images and media
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Application views/pages
│   │   ├── styles/         # Stylesheets
│   │   ├── App.jsx         # Root React component
│   │   └── main.jsx        # Frontend entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

---

## Getting Started (Development Setup)

> **Note:** The application is currently under active development; core module routes and database schemas are being built out.

### Prerequisites

- **Python** 3.12+
- **Node.js** & **npm**
- **MySQL** Server

### 1. Clone the Repository

```bash
git clone <repository-url>
cd connect.us
```

### 2. Backend Setup (Flask)

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\venv\Scripts\Activate.ps1`
- **macOS/Linux:** `source venv/bin/activate`

Create `backend/.env` from `.env.example` and set `SECRET_KEY` to a random value (the server refuses to start without one):

```bash
cp .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Emails (verification codes and task reminders) go out through the `SMTP_*` settings in `.env`. Leave `SMTP_HOST` empty during development and each email is printed to the server console instead. To also see the code on the verify screen, set `EXPOSE_DEV_VERIFICATION_CODE=true`.

Install dependencies and start the server:

```bash
pip install -r requirements.txt
python app.py
```

The Flask development server runs at `http://127.0.0.1:5000/`.

#### Using MySQL

By default the app uses SQLite (`backend/connect_us.db`) and creates its tables itself. To use MySQL instead, create the database from `database/schema.sql`, then set `DB_ENGINE=mysql` and the `DB_*` settings in `.env`. Run this from the repository root:

```bash
mysql -u root -p < database/schema.sql
```

A MySQL database created before 25 Dec 2026 needs one migration. It is safe to run more than once:

```bash
mysql -u root -p < database/migrate-2026-12-25-tasks-completed-by.sql
```

#### Daily reminders

`send-reminders` runs these steps:
- Adds renewal tasks for documents that have come within 30 days of expiry, and raises a renewal task to High priority once its document has expired.
- Emails the assignee of each open task 30, 15 and 7 days before it is due, and adds the matching in-app notifications.
- Tells each family member in the app about events in the coming week. The person a birthday or anniversary is about isn't told.
- Deletes notifications that were read more than 90 days ago.

Each email is recorded in `email_logs`, so running the command twice sends nothing new. A failed email is retried on the next run. Run it from `backend/`:

```bash
venv/bin/flask --app app send-reminders
```

Schedule it once a day with cron (`crontab -e`), for example at 7:00:

```cron
0 7 * * * cd /path/to/connect.us/backend && venv/bin/flask --app app send-reminders >> reminders.log 2>&1
```

### 3. Frontend Setup (React + Vite)

Open a new terminal in the project root:

```bash
cd frontend
npm install
npm run dev
```

---

## Contributors

- **Anisha Chandgude**
- **Aditya Bhandari**

---

## Project Status

**Currently under active development** as an academic project.
