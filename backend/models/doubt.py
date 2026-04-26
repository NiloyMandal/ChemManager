from extensions import db
from datetime import datetime, timezone
from sqlalchemy import Enum


class Doubt(db.Model):
    __tablename__ = "doubts"

    id = db.Column(db.Integer, primary_key=True)

    question_text = db.Column(db.Text, nullable=False)
    tutor_reply = db.Column(db.Text)

    status = db.Column(
        Enum("pending", "resolved", name="doubt_status"),
        default="pending"
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    replied_at = db.Column(db.DateTime)

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False
    )

    tutor_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True
    )

    student = db.relationship("User", foreign_keys=[student_id])
    tutor = db.relationship("User", foreign_keys=[tutor_id])

    @property
    def student_name(self):
        return self.student.name if self.student else None
