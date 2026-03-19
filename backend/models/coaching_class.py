from extensions import db 
from datetime import datetime, timezone


# -------------------- COACHING CLASS --------------------

class CoachingClass(db.Model):
    __tablename__ = "coaching_classes"

    id = db.Column(db.Integer, primary_key=True)
    class_name = db.Column(db.String(120), nullable=False)
    session_link = db.Column(db.String(255))
    scheduled_datetime = db.Column(db.DateTime)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    students = db.relationship("User", back_populates="coaching_class")
