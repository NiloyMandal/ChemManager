from backend.extensions import db 
from datetime import datetime, timezone

# -------------------- MEETING --------------------

class Meeting(db.Model):
    __tablename__ = "meetings"

    id = db.Column(db.Integer, primary_key=True)
    meeting_name = db.Column(db.String(120))
    scheduled_at = db.Column(db.DateTime)
    meeting_link = db.Column(db.String(255))

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    organizer_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    participant_id = db.Column(db.Integer, db.ForeignKey("users.id"))

    organizer = db.relationship("User", foreign_keys=[organizer_id])
    participant = db.relationship("User", foreign_keys=[participant_id])