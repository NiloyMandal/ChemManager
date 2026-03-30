# backend/celery/services/email_service.py

import os
import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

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
