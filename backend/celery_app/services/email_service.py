# backend/celery/services/email_service.py

import os
import smtplib
import logging
from datetime import datetime, timezone
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from extensions import db
from models import EmailLog

logger = logging.getLogger(__name__)

def send_email(
    to: str,
    subject: str,
    html_content: str,
    attachment_bytes: bytes | None = None,
    attachment_filename: str | None = None,
):
    # Read SMTP config at call time so .env changes are picked up by workers
    smtp_server = os.getenv("EMAIL_SMTP_SERVER", "localhost")
    smtp_port = int(os.getenv("EMAIL_SMTP_PORT", 1025))
    sender_email = os.getenv("EMAIL_SENDER", "admin@yourapp.com")
    use_tls = os.getenv("EMAIL_USE_TLS", "False").lower() in ("1", "true", "yes")
    username = os.getenv("EMAIL_USERNAME")
    password = os.getenv("EMAIL_PASSWORD")

    msg = MIMEMultipart()
    msg["To"] = to
    msg["From"] = sender_email
    msg["Subject"] = subject
    msg.attach(MIMEText(html_content, "html"))

    if attachment_bytes is not None:
        filename = attachment_filename or "attachment.pdf"
        attachment_part = MIMEApplication(attachment_bytes, _subtype="pdf")
        attachment_part.add_header(
            "Content-Disposition",
            "attachment",
            filename=filename,
        )
        msg.attach(attachment_part)

    try:
        with smtplib.SMTP(smtp_server, smtp_port) as server:
            if use_tls:
                server.starttls()
            if username:
                server.login(username, password or "")
            server.send_message(msg)
        logger.info(f"[EMAIL SENT] → {to}")
    except Exception as e:
        logger.error(f"[EMAIL FAILED] → {to} | Error: {e}")
        raise


def send_email_with_log(
    to: str,
    subject: str,
    html_content: str,
    related_type: str,
    related_id: int,
    attachment_bytes: bytes | None = None,
    attachment_filename: str | None = None,
):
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
        send_email(
            to,
            subject,
            html_content,
            attachment_bytes=attachment_bytes,
            attachment_filename=attachment_filename,
        )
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
