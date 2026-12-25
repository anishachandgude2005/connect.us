"""Outbound email on stdlib smtplib, configured by the SMTP_* settings in .env."""
import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)

DEFAULT_SMTP_PORT = 587
SMTP_TIMEOUT_SECONDS = 15
TRUE_VALUES = {"1", "true", "yes", "on"}


def _setting(name, default=""):
    # Read on every send, so the CLI job and tests see the current environment.
    return os.getenv(name, default).strip()


def send_email(to_address, subject, body):
    """Send a plain-text email; returns True once the server accepts it.

    Without SMTP_HOST (local development) the email is printed to the console instead.
    A failure is logged and returns False, so callers can record it and retry later.
    """
    host = _setting("SMTP_HOST")
    if not host:
        print(f"[Connect.us Mail] To: {to_address}\nSubject: {subject}\n\n{body}\n", flush=True)
        return True

    message = EmailMessage()
    message["From"] = _setting("SMTP_FROM") or _setting("SMTP_USER")
    message["To"] = to_address
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP(host, int(_setting("SMTP_PORT") or DEFAULT_SMTP_PORT), timeout=SMTP_TIMEOUT_SECONDS) as server:
            if _setting("SMTP_USE_TLS", "true").lower() in TRUE_VALUES:
                server.starttls()
            if _setting("SMTP_USER"):
                server.login(_setting("SMTP_USER"), _setting("SMTP_PASSWORD"))
            server.send_message(message)
        return True
    except (smtplib.SMTPException, OSError, ValueError) as error:
        logger.warning("Email to %s failed: %s", to_address, error)
        return False


def app_link(path):
    """An absolute link into the web app for an email, or '' when APP_URL is not set."""
    base_url = _setting("APP_URL").rstrip("/")
    return f"{base_url}{path}" if base_url else ""
