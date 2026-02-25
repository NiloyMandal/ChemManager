from backend.extensions import db 
from datetime import datetime, timezone 
from sqlalchemy.dialects.postgresql import JSONB

# -------------------- CHEMICALS --------------------

class Chemical(db.Model):
    __tablename__ = "chemicals"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    formula = db.Column(db.String(50))
    hazard_level = db.Column(db.String(50))
    properties = db.Column(JSONB)


# -------------------- EXPERIMENT --------------------

class Experiment(db.Model):
    __tablename__ = "experiments"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120))
    description = db.Column(db.Text)
    difficulty_level = db.Column(db.String(50))
    simulation_config = db.Column(JSONB)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


class ExperimentAttempt(db.Model):
    __tablename__ = "experiment_attempts"

    id = db.Column(db.Integer, primary_key=True)
    actions_log = db.Column(JSONB)
    result_summary = db.Column(db.Text)
    score = db.Column(db.Float)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)
    experiment_id = db.Column(db.Integer, db.ForeignKey("experiments.id"))

    student = db.relationship("User", backref="experiment_attempts")
    experiment = db.relationship("Experiment", backref="attempts")