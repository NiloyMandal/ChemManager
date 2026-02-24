from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy import Enum

db = SQLAlchemy()


# -------------------- ROLE --------------------

class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(64), unique=True, nullable=False)
    description = db.Column(db.String(255))


# -------------------- USER --------------------

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    logged_at = db.Column(db.DateTime)
    is_active = db.Column(db.Boolean, default=True)

    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=False)
    role = db.relationship("Role", backref="users")

    # Parent → Student
    parent_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    parent = db.relationship("User", remote_side=[id], backref="children")

    # Student belongs to ONE class (simplified structure)
    class_id = db.Column(db.Integer, db.ForeignKey("coaching_classes.id"), index=True)

    def has_role(self, role_name):
        return self.role and self.role.name == role_name


# -------------------- COACHING CLASS --------------------

class CoachingClass(db.Model):
    __tablename__ = "coaching_classes"

    id = db.Column(db.Integer, primary_key=True)
    class_name = db.Column(db.String(120), nullable=False)
    session_link = db.Column(db.String(255))
    scheduled_datetime = db.Column(db.DateTime)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    students = db.relationship("User", backref="coaching_class")


# -------------------- ASSIGNMENT --------------------

class Assignment(db.Model):
    __tablename__ = "assignments"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    level = db.Column(db.Integer)  # 1–5
    deadline = db.Column(db.DateTime)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    tutor = db.relationship("User")


# -------------------- QUESTION --------------------

class Question(db.Model):
    __tablename__ = "questions"

    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.Text, nullable=False)

    assignment_id = db.Column(db.Integer, db.ForeignKey("assignments.id"))
    assignment = db.relationship("Assignment", backref="questions")

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))


class AnswerOption(db.Model):
    __tablename__ = "answer_options"

    id = db.Column(db.Integer, primary_key=True)
    option_text = db.Column(db.String(255), nullable=False)
    is_correct = db.Column(db.Boolean, default=False)

    question_id = db.Column(db.Integer, db.ForeignKey("questions.id"), nullable=False)


# -------------------- PERFORMANCE --------------------

class Performance(db.Model):
    __tablename__ = "performance"

    id = db.Column(db.Integer, primary_key=True)
    score = db.Column(db.Float)

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)
    question_id = db.Column(db.Integer, db.ForeignKey("questions.id"))

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student = db.relationship("User", backref="performances")
    question = db.relationship("Question")


# -------------------- FEES --------------------

class Fee(db.Model):
    __tablename__ = "fees"

    id = db.Column(db.Integer, primary_key=True)
    total_amount = db.Column(db.Float, nullable=False)
    paid_amount = db.Column(db.Float, default=0)

    status = db.Column(
        Enum("paid", "partial", "unpaid", name="fee_status"),
        default="unpaid"
    )

    due_date = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    student = db.relationship("User", backref="fees")


# -------------------- ATTENDANCE --------------------

class Attendance(db.Model):
    __tablename__ = "attendance"

    id = db.Column(db.Integer, primary_key=True)
    date = db.Column(db.Date, nullable=False, index=True)

    status = db.Column(
        Enum("present", "absent", name="attendance_status"),
        default="absent"
    )

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    student = db.relationship("User", backref="attendance_records")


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

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)
    student = db.relationship("User", backref="tasks")


# -------------------- DOUBT CLEARING --------------------

class Doubt(db.Model):
    __tablename__ = "doubts"

    id = db.Column(db.Integer, primary_key=True)
    question_text = db.Column(db.Text, nullable=False)
    tutor_reply = db.Column(db.Text)

    status = db.Column(
        Enum("pending", "resolved", name="doubt_status"),
        default="pending"
    )

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    student_id = db.Column(db.Integer, db.ForeignKey("users.id"), index=True)
    tutor_id = db.Column(db.Integer, db.ForeignKey("users.id"))

    student = db.relationship("User", foreign_keys=[student_id])
    tutor = db.relationship("User", foreign_keys=[tutor_id])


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


# -------------------- 3D MODELS --------------------

class Model3D(db.Model):
    __tablename__ = "models"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120))
    type = db.Column(db.String(50))
    file_url = db.Column(db.String(255))
    description = db.Column(db.Text)

    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    uploaded_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    uploader = db.relationship("User", backref="models")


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
