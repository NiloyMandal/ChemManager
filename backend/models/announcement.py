from extensions import db
from datetime import datetime, timezone


class Announcement(db.Model):
    __tablename__ = "announcements"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    body = db.Column(db.Text, default="")
    batch_id = db.Column(
        db.Integer, db.ForeignKey("coaching_classes.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_by = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_at = db.Column(
        db.DateTime, default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    batch = db.relationship("CoachingClass", backref="announcements")
    author = db.relationship("User", backref="announcements")
