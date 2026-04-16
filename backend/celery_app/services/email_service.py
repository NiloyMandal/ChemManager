# backend/celery/services/email_service.py

import os
import smtplib
import logging
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from extensions import db
from models import EmailLog

logger = logging.getLogger(__name__)

SMTP_SERVER = os.getenv("EMAIL_SMTP_SERVER", "localhost")
SMTP_PORT = int(os.getenv("EMAIL_SMTP_PORT", 1025))
SENDER_EMAIL = os.getenv("EMAIL_SENDER", "admin@yourapp.com")
EMAIL_USE_TLS = os.getenv("EMAIL_USE_TLS", "False").lower() in ("1", "true", "yes")
EMAIL_USERNAME = os.getenv("EMAIL_USERNAME")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")


def send_email(to: str, subject: str, html_content: str):
    msg = MIMEMultipart()
    msg["To"] = to
    msg["From"] = SENDER_EMAIL
    msg["Subject"] = subject
    msg.attach(MIMEText(html_content, "html"))

    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            if EMAIL_USE_TLS:
                server.starttls()
            if EMAIL_USERNAME:
                server.login(EMAIL_USERNAME, EMAIL_PASSWORD or "")
            server.send_message(msg)
        logger.info(f"[EMAIL SENT] → {to}")
    except Exception as e:
        logger.error(f"[EMAIL FAILED] → {to} | Error: {e}")
        raise


def send_email_with_log(to: str, subject: str, html_content: str, related_type: str, related_id: int):
    log_entry = EmailLog(
        recipient_email=to,
        subject=subject,
        status="pending",
        related_type=related_type,
        related_id=related_id,
    )
    db.session.add(log_entry)
    db.session.commit()

    try:
        send_email(to, subject, html_content)
        log_entry.status = "sent"
        log_entry.sent_at = datetime.now(timezone.utc)
        db.session.commit()
        logger.info(
            f"[EMAIL LOGGED SENT] → {to} | related={related_type}:{related_id}"
        )
    except Exception as exc:
        log_entry.status = "failed"
        log_entry.error_message = str(exc)
        db.session.commit()
        logger.error(
            f"[EMAIL LOGGED FAILED] → {to} | related={related_type}:{related_id} | Error: {exc}"
        )
        raise
