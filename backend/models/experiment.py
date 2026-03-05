from extensions import db 
from datetime import datetime, timezone 
from sqlalchemy import JSON

# -------------------- CHEMICALS --------------------

class Chemical(db.Model):
    __tablename__ = "chemicals"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    formula = db.Column(db.String(50))
    hazard_level = db.Column(db.String(50))
    properties = db.Column(JSON)


# -------------------- EXPERIMENT --------------------

class Experiment(db.Model):
    __tablename__ = "experiments"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120))
    description = db.Column(db.Text)
    difficulty_level = db.Column(db.String(50))
    simulation_config = db.Column(JSON)

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )



class ExperimentAttempt(db.Model):
    __tablename__ = "experiment_attempts"

    id = db.Column(db.Integer, primary_key=True)

    mode = db.Column(db.String(20))  # demo, practice, exam
    is_submitted = db.Column(db.Boolean, default=False)

    actions_log = db.Column(JSON)
    result_summary = db.Column(db.Text)

    score = db.Column(db.Float)
    max_score = db.Column(db.Float)

    is_graded = db.Column(db.Boolean, default=False)
    graded_at = db.Column(db.DateTime)

    started_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    submitted_at = db.Column(db.DateTime)

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        index=True
    )

    experiment_id = db.Column(
        db.Integer,
        db.ForeignKey("experiments.id"),
        index=True
    )

    student = db.relationship("User", backref="experiment_attempts")
    experiment = db.relationship("Experiment", backref="attempts")

