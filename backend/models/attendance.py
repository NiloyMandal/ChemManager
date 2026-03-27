from extensions import db 
from datetime import datetime, timezone
from sqlalchemy import Enum

# -------------------- ATTENDANCE --------------------

class AttendanceSession(db.Model):
    __tablename__ = "attendance_sessions"

    id = db.Column(db.Integer, primary_key=True)

    class_id = db.Column(db.Integer, db.ForeignKey("coaching_classes.id", ondelete="CASCADE"), nullable=False, index=True)
    class_ref = db.relationship("CoachingClass", backref="attendance_sessions")

    session_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.DateTime)
    expiry_time = db.Column(db.DateTime)

    otp = db.Column(db.Integer, nullable=False)

    is_active = db.Column(db.Boolean, default=True)
    failed_attempts = db.Column(db.Integer, default=0)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


class Attendance(db.Model):
    __tablename__ = "attendance"
    __table_args__ = (
    db.UniqueConstraint('student_id', 'session_id', name='unique_student_session'),)

    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, nullable=False, index=True)

    status = db.Column(
        Enum("present", "absent", name="attendance_status"),
        default="absent"
    )

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    session_id = db.Column(
    db.Integer,
    db.ForeignKey("attendance_sessions.id", ondelete="CASCADE"),
    nullable=False,
    index=True)

    session = db.relationship("AttendanceSession", backref="attendance_records")
    student_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    student = db.relationship("User", backref="attendance_records")