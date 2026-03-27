from extensions import db 
from datetime import datetime, timezone 
from sqlalchemy import JSON

# -------------------- CHEMICALS --------------------

class Chemical(db.Model):
    __tablename__ = "chemicals"

    id = db.Column(db.Integer, primary_key=True)
    slug = db.Column(db.String(50), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=False)
    chemical_type = db.Column(db.String(20), nullable=False)  # acid, base, metal, salt, indicator, neutral
    color = db.Column(db.String(50))       # Tailwind class e.g. "bg-red-500"
    hex_color = db.Column(db.String(20))   # e.g. "#ef4444"
    formula = db.Column(db.String(50))
    state = db.Column(db.String(10), default="liquid")  # liquid or solid
    ph_value = db.Column(db.Float, default=7.0)
    hazard_level = db.Column(db.String(50))
    properties = db.Column(JSON)


# -------------------- REACTIONS --------------------

class Reaction(db.Model):
    __tablename__ = "reactions"

    id = db.Column(db.Integer, primary_key=True)
    reactant_slugs = db.Column(db.String(200), unique=True, nullable=False)  # sorted "+" joined e.g. "hcl+naoh"
    equation = db.Column(db.String(300))
    description = db.Column(db.Text, nullable=False)
    result_color = db.Column(db.String(50))
    result_hex = db.Column(db.String(20))
    bubbles = db.Column(db.Boolean, default=False)
    precipitate = db.Column(db.String(20))  # white, brown, blue, green, yellow
    heat = db.Column(db.Integer)            # temp increase in Celsius
    ph_change = db.Column(db.Float)
    consumes_solids = db.Column(db.Boolean, default=False)
    safety_warning = db.Column(db.String(300))
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


# -------------------- EXPERIMENT --------------------

class Experiment(db.Model):
    __tablename__ = "experiments"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120))
    description = db.Column(db.Text)
    difficulty_level = db.Column(db.Integer)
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
        db.ForeignKey("users.id", ondelete="CASCADE"),
        index=True
    )

    experiment_id = db.Column(
        db.Integer,
        db.ForeignKey("experiments.id", ondelete="CASCADE"),
        index=True
    )

    student = db.relationship("User", backref="experiment_attempts")
    experiment = db.relationship("Experiment", backref="attempts")

