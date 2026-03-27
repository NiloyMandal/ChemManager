from extensions import db 
from datetime import datetime, timezone
from sqlalchemy import Enum

# -------------------- TASK (STUDY PLANNER) --------------------

class Task(db.Model):
    __tablename__ = "tasks"

    id = db.Column(db.Integer, primary_key=True)
    task_name = db.Column(db.String(120), nullable=False)
    task_description = db.Column(db.Text)

    start_datetime = db.Column(db.DateTime)
    end_datetime = db.Column(db.DateTime)

    status = db.Column(
        Enum("pending", "completed", "overdue", name="task_status"),
        default="pending"
    )

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), index=True)
    student = db.relationship("User", backref="tasks")