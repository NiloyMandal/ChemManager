from extensions import db
from datetime import datetime, timezone


class WeeklySchedule(db.Model):
    __tablename__ = "weekly_schedules"

    id = db.Column(db.Integer, primary_key=True)
    day = db.Column(db.String(20), nullable=False)
    time_start = db.Column(db.String(10), nullable=False)
    time_end = db.Column(db.String(10))
    subject = db.Column(db.String(120), nullable=False)
    batch = db.Column(db.String(120))
    teacher = db.Column(db.String(120))
    room = db.Column(db.String(120))
    meeting_link = db.Column(db.String(500))

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
