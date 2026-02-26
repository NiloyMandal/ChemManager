from extensions import db 
from datetime import datetime, timezone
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
    question = db.relationship("Question", backref="options")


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