ROLE_ADMIN = "Family admin"
ROLE_MEMBER = "Member"
ROLES = (ROLE_ADMIN, ROLE_MEMBER)

ACCOUNT_STATUS_ACTIVE = "active"
# Added by a family admin and waiting for the person to set a password from their email link.
ACCOUNT_STATUS_INVITED = "invited"
ACCOUNT_SETUP_TTL_DAYS = 7
# The web app's set-password page, which the emailed link opens.
ACCOUNT_SETUP_PATH = "/set-password"

EMAIL_MAX_LENGTH = 180

VERIFICATION_CODE_TTL_MINUTES = 15
MAX_VERIFICATION_ATTEMPTS = 5
RESEND_COOLDOWN_SECONDS = 60

BLOOD_GROUPS = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")
EMERGENCY_STATUS_ADDED = "added"
EMERGENCY_STATUS_MISSING = "missing"
EMERGENCY_STATUSES = (EMERGENCY_STATUS_ADDED, EMERGENCY_STATUS_MISSING)
MEDICAL_NOTES_MAX_LENGTH = 1000

DOCUMENT_CATEGORIES = ("Passport", "Insurance", "ID Card", "Property", "Medical", "Vehicle", "Financial", "Other")
DOCUMENT_CATEGORY_DEFAULT = "Other"
DOCUMENT_NOTES_MAX_LENGTH = 1000
# ERD DOCUMENTS.expiry_status, APPLIANCES.warranty_status and amc_status: worked out from an end
# date and today, never stored. Undated documents count as valid; undated cover is not available.
EXPIRY_STATUS_VALID = "valid"
EXPIRY_STATUS_EXPIRING_SOON = "expiring_soon"
EXPIRY_STATUS_EXPIRED = "expired"
EXPIRY_STATUS_NOT_AVAILABLE = "not_available"
EXPIRY_STATUSES = (EXPIRY_STATUS_VALID, EXPIRY_STATUS_EXPIRING_SOON, EXPIRY_STATUS_EXPIRED)
COVER_STATUSES = EXPIRY_STATUSES + (EXPIRY_STATUS_NOT_AVAILABLE,)
EXPIRY_WARNING_DAYS = 30

NOTES_MAX_LENGTH = 1000

MAINTENANCE_TYPE_ROUTINE_SERVICE = "Routine service"
MAINTENANCE_TYPE_REPAIR = "Repair"
MAINTENANCE_TYPE_INSPECTION = "Inspection"
MAINTENANCE_TYPES = (MAINTENANCE_TYPE_ROUTINE_SERVICE, MAINTENANCE_TYPE_REPAIR, MAINTENANCE_TYPE_INSPECTION)
MAINTENANCE_STATUS_SCHEDULED = "Scheduled"
MAINTENANCE_STATUS_COMPLETED = "Completed"
MAINTENANCE_STATUS_CANCELLED = "Cancelled"
# Derived, never stored: a Scheduled record whose date has passed.
MAINTENANCE_STATUS_OVERDUE = "Overdue"
MAINTENANCE_DISPLAY_STATUSES = (
    MAINTENANCE_STATUS_SCHEDULED,
    MAINTENANCE_STATUS_OVERDUE,
    MAINTENANCE_STATUS_COMPLETED,
    MAINTENANCE_STATUS_CANCELLED,
)

TASK_STATUS_PENDING = "Pending"
TASK_STATUS_IN_PROGRESS = "In Progress"
TASK_STATUS_COMPLETED = "Completed"
TASK_STATUSES = (TASK_STATUS_PENDING, TASK_STATUS_IN_PROGRESS, TASK_STATUS_COMPLETED)
# Derived, never stored, and usable as list filters: Overdue is an open task whose due date has
# passed; Open is any task not completed.
TASK_STATUS_OVERDUE = "Overdue"
TASK_STATUS_OPEN = "Open"
TASK_FILTER_STATUSES = TASK_STATUSES + (TASK_STATUS_OVERDUE, TASK_STATUS_OPEN)
TASK_ORIGIN_AUTO = "auto"
TASK_ORIGIN_MANUAL = "manual"
TASK_ORIGINS = (TASK_ORIGIN_AUTO, TASK_ORIGIN_MANUAL)

# Shared by tasks and purchase requests.
PRIORITY_LOW = "Low"
PRIORITY_MEDIUM = "Medium"
PRIORITY_HIGH = "High"
PRIORITIES = (PRIORITY_LOW, PRIORITY_MEDIUM, PRIORITY_HIGH)

PURCHASE_STATUS_PENDING = "Pending"
PURCHASE_STATUS_APPROVED = "Approved"
PURCHASE_STATUS_REJECTED = "Rejected"
PURCHASE_STATUS_BOUGHT = "Bought"
PURCHASE_STATUSES = (
    PURCHASE_STATUS_PENDING,
    PURCHASE_STATUS_APPROVED,
    PURCHASE_STATUS_REJECTED,
    PURCHASE_STATUS_BOUGHT,
)

EVENT_TYPE_BIRTHDAY = "Birthday"
EVENT_TYPE_ANNIVERSARY = "Anniversary"
EVENT_TYPE_FAMILY_FUNCTION = "Family Function"
EVENT_TYPE_FESTIVAL = "Festival"
EVENT_TYPE_OTHER = "Other"
EVENT_TYPES = (
    EVENT_TYPE_BIRTHDAY,
    EVENT_TYPE_ANNIVERSARY,
    EVENT_TYPE_FAMILY_FUNCTION,
    EVENT_TYPE_FESTIVAL,
    EVENT_TYPE_OTHER,
)

# What a calendar item points at; reference_id is that record's id.
CALENDAR_ITEM_EVENT = "event"
CALENDAR_ITEM_TASK = "task"
CALENDAR_ITEM_DOCUMENT = "document"
CALENDAR_ITEM_APPLIANCE = "appliance"
CALENDAR_ITEM_MAINTENANCE = "maintenance"
CALENDAR_ITEM_TYPES = (
    CALENDAR_ITEM_EVENT,
    CALENDAR_ITEM_TASK,
    CALENDAR_ITEM_DOCUMENT,
    CALENDAR_ITEM_APPLIANCE,
    CALENDAR_ITEM_MAINTENANCE,
)
# Long enough for a year view; keeps one request from reading every row.
CALENDAR_MAX_RANGE_DAYS = 366

# NOTIFICATIONS.notification_type: reference_id is the id of the record this names. Documents and
# maintenance get a task first, so their reminders are Task notifications.
NOTIFICATION_TYPE_TASK = "Task"
NOTIFICATION_TYPE_EVENT = "Event"
NOTIFICATION_TYPE_PURCHASE = "Purchase"
NOTIFICATION_TYPES = (NOTIFICATION_TYPE_TASK, NOTIFICATION_TYPE_EVENT, NOTIFICATION_TYPE_PURCHASE)
NOTIFICATION_STATUS_UNREAD = "Unread"
NOTIFICATION_STATUS_READ = "Read"
NOTIFICATION_STATUSES = (NOTIFICATION_STATUS_UNREAD, NOTIFICATION_STATUS_READ)
NOTIFICATION_TITLE_MAX_LENGTH = 150
# Read notifications are deleted after this long; unread ones stay until they are read.
NOTIFICATION_RETENTION_DAYS = 90
# How far ahead the family hears about an event, in the app only (EMAIL_LOGS covers tasks).
EVENT_REMINDER_DAYS = 7

# EMAIL_LOGS.alert_type, keyed by how many days before the due date it goes out (most urgent first).
REMINDER_ALERTS = {7: "7-day", 15: "15-day", 30: "30-day"}
EMAIL_STATUS_PENDING = "pending"
EMAIL_STATUS_SENT = "sent"
EMAIL_STATUS_FAILED = "failed"

# The appliance list's `service` filter: a scheduled visit due within EXPIRY_WARNING_DAYS, or overdue.
APPLIANCE_SERVICE_DUE = "due"

DASHBOARD_UPCOMING_DAYS = 30
# Rows in the dashboard's upcoming dates and my tasks lists.
DASHBOARD_LIST_LIMIT = 6
# Recent activity sends the newest this many: the dashboard shows a few, and "View all" the rest.
DASHBOARD_ACTIVITY_LIMIT = 20
# Recent activity items use the calendar's item types, plus purchase requests.
ACTIVITY_PURCHASE = "purchase"
