from extensions import db 
from datetime import datetime, timezone

class Performance(db.Model):
    __tablename__ = "performances"

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True
    )

    # Assignment stats
    total_assignment_score = db.Column(db.Float, default=0)
    total_assignment_max_score = db.Column(db.Float, default=0)
    assignment_average = db.Column(db.Float, default=0)

    # Experiment stats
    total_experiment_score = db.Column(db.Float, default=0)
    total_experiment_max_score = db.Column(db.Float, default=0)
    experiment_average = db.Column(db.Float, default=0)

    # Overall
    overall_average = db.Column(db.Float, default=0)

    last_updated = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    student = db.relationship("User", backref="performance")

