from extensions import db
from datetime import datetime, timezone
from sqlalchemy import Enum


class EmailLog(db.Model):
    __tablename__ = "email_logs"
    __table_args__ = (
        db.Index(
            "idx_email_log_duplicate_check",
            "recipient_email",
            "related_type",
            "related_id",
            "subject",
            "status",
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    recipient_email = db.Column(db.String(255), nullable=False, index=True)
    subject = db.Column(db.String(255), nullable=False)
    status = db.Column(
        Enum("pending", "sent", "failed", name="email_log_status"),
        nullable=False,
        default="pending",
    )
    error_message = db.Column(db.Text, nullable=True)
    related_type = db.Column(db.String(50), nullable=False)
    related_id = db.Column(db.Integer, nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    sent_at = db.Column(db.DateTime, nullable=True)
