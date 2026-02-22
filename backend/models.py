from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.dialects.postgresql import JSONB
from datetime import datetime, timezone

db = SQLAlchemy()


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(64), unique=True, nullable=False)
    description = db.Column(db.String(255))



class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    logged_at = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)

    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=False)
    role = db.relationship("Role", backref="users")

    # Self-referential relationship (Parent → Student)
    parent_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    parent = db.relationship("User", remote_side=[id], backref="children")

    def has_role(self, role_name):
        return self.role and self.role.name == role_name



class Fee(db.Model):
    __tablename__ = "fees"

    id = db.Column(db.Integer, primary_key=True)
    total_amount = db.Column(db.Float, nullable=False)
    paid_amount = db.Column(db.Float, default=0)
    status = db.Column(db.String(20))  # paid / partial / unpaid

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    student = db.relationship("User", backref="fees")


class Attendance(db.Model):
    __tablename__ = "attendance"

    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20))  # present / absent

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    student = db.relationship("User", foreign_keys=[student_id], backref="attendance_records")



class Question(db.Model):
    __tablename__ = "questions"

    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.Text, nullable=False)



class AnswerOption(db.Model):
    __tablename__ = "answer_options"

    id = db.Column(db.Integer, primary_key=True)
    option_text = db.Column(db.String(255), nullable=False)
    is_correct = db.Column(db.Boolean, default=False)

    question_id = db.Column(db.Integer, db.ForeignKey("questions.id"), nullable=False)
    question = db.relationship("Question", backref="options")



class CoachingClass(db.Model):
    __tablename__ = "coaching_classes"

    id = db.Column(db.Integer, primary_key=True)
    class_name = db.Column(db.String(120), nullable=False)
    session_link = db.Column(db.String(255))
    scheduled_datetime = db.Column(db.DateTime)



class Task(db.Model):
    __tablename__ = "tasks"

    id = db.Column(db.Integer, primary_key=True)
    task_name = db.Column(db.String(120), nullable=False)
    task_description = db.Column(db.Text)
    start_datetime = db.Column(db.DateTime)
    end_datetime = db.Column(db.DateTime)
    status = db.Column(db.String(20))  # pending / completed / overdue

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    student = db.relationship("User", backref="tasks")



class Performance(db.Model):
    __tablename__ = "performance"

    id = db.Column(db.Integer, primary_key=True)
    score = db.Column(db.Float)

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    question_id = db.Column(db.Integer, db.ForeignKey("questions.id"))

    student = db.relationship("User", backref="performances")
    question = db.relationship("Question")



class Meeting(db.Model):
    __tablename__ = "meetings"

    id = db.Column(db.Integer, primary_key=True)
    meeting_name = db.Column(db.String(120))
    datetime = db.Column(db.DateTime)
    meeting_link = db.Column(db.String(255))

    organizer_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    participant_id = db.Column(db.Integer, db.ForeignKey("users.id"))

    organizer = db.relationship("User", foreign_keys=[organizer_id])
    participant = db.relationship("User", foreign_keys=[participant_id])



class Model3D(db.Model):
    __tablename__ = "models"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    type = db.Column(db.String(50))  # molecule / anatomy / physics
    file_url = db.Column(db.String(255))
    description = db.Column(db.Text)

    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    uploader = db.relationship("User", backref="models")



class Chemical(db.Model):
    __tablename__ = "chemicals"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    formula = db.Column(db.String(50))
    hazard_level = db.Column(db.String(50))
    properties = db.Column(JSONB)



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

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    experiment_id = db.Column(db.Integer, db.ForeignKey("experiments.id"))

    student = db.relationship("User", backref="experiment_attempts")
    experiment = db.relationship("Experiment", backref="attempts")
