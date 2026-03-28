# controllers/celery/services/email_service.py

import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

logger = logging.getLogger(__name__)

SMTP_SERVER = "localhost"
SMTP_PORT = 1025   # MailHog or local SMTP
SENDER_EMAIL = "admin@yourapp.com"


def send_email(to: str, subject: str, html_content: str):
    try:
        msg = MIMEMultipart()
        msg["To"] = to
        msg["From"] = SENDER_EMAIL
        msg["Subject"] = subject

        msg.attach(MIMEText(html_content, "html"))

        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.send_message(msg)

        logger.info(f"[EMAIL SENT] → {to}")

    except Exception as e:
        logger.error(f"[EMAIL FAILED] → {to} | Error: {str(e)}")
        raise
