from email.mime.multipart import MIMEMultipart

from celery_app.services.email_service import send_email, send_email_with_log
from models import EmailLog


class _FakeSMTP:
    instances = []

    def __init__(self, host, port):
        self.host = host
        self.port = port
        self.started_tls = False
        self.logged_in = None
        self.sent_messages = []
        _FakeSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def starttls(self):
        self.started_tls = True

    def login(self, username, password):
        self.logged_in = (username, password)

    def send_message(self, message):
        self.sent_messages.append(message)


def test_send_email_attaches_pdf(monkeypatch):
    _FakeSMTP.instances.clear()
    monkeypatch.setattr("celery_app.services.email_service.smtplib.SMTP", _FakeSMTP)

    send_email(
        "student@example.com",
        "Detailed Report",
        "<p>Hello</p>",
        attachment_bytes=b"%PDF-1.4 sample",
        attachment_filename="report.pdf",
    )

    smtp_instance = _FakeSMTP.instances[0]
    message = smtp_instance.sent_messages[0]

    assert isinstance(message, MIMEMultipart)
    assert message["To"] == "student@example.com"
    assert message["Subject"] == "Detailed Report"

    payload = message.get_payload()
    assert len(payload) == 2
    assert payload[0].get_content_type() == "text/html"
    assert payload[1].get_content_type() == "application/pdf"
    assert payload[1].get_filename() == "report.pdf"


def test_send_email_with_log_marks_sent_with_attachment(app, monkeypatch):
    _FakeSMTP.instances.clear()
    monkeypatch.setattr("celery_app.services.email_service.smtplib.SMTP", _FakeSMTP)

    with app.app_context():
        send_email_with_log(
            "parent@example.com",
            "Performance Report",
            "<p>Summary</p>",
            "performance",
            7,
            attachment_bytes=b"%PDF-1.4 report",
            attachment_filename="performance-report.pdf",
        )

        log_entry = EmailLog.query.filter_by(
            recipient_email="parent@example.com",
            related_type="performance",
            related_id=7,
        ).one()

        assert log_entry.status == "sent"
        assert log_entry.sent_at is not None

    smtp_instance = _FakeSMTP.instances[0]
    message = smtp_instance.sent_messages[0]
    assert message.get_payload()[1].get_filename() == "performance-report.pdf"