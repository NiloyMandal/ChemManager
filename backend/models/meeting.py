from extensions import db
from datetime import datetime, timezone
from sqlalchemy import DateTime, Enum
from sqlalchemy.types import TypeDecorator


class UTCDateTime(TypeDecorator):
    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


# -------------------- MEETING --------------------

class Meeting(db.Model):
    __tablename__ = "meetings"

    id = db.Column(db.Integer, primary_key=True)

    meeting_name = db.Column(db.String(120))
    scheduled_at = db.Column(UTCDateTime(), nullable=False)

    duration_minutes = db.Column(db.Integer, default=15)

    status = db.Column(
        db.String(20),
        default="scheduled"  # scheduled / completed / cancelled
    )

    meeting_link = db.Column(db.String(255))
    notes = db.Column(db.Text, default="")

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    organizer_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)
    participant_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)

    organizer = db.relationship("User", foreign_keys=[organizer_id])
    participant = db.relationship("User", foreign_keys=[participant_id])


# ------------------- Tutor Availability -------------------------


class TutorAvailability(db.Model):
    __tablename__ = "tutor_availability"

    id = db.Column(db.Integer, primary_key=True)

    tutor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)
    available_from = db.Column(db.DateTime, nullable=False)
    available_to = db.Column(db.DateTime, nullable=False)

    is_booked = db.Column(db.Boolean, default=False)

    tutor = db.relationship("User")
