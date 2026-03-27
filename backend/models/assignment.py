from extensions import db
from datetime import datetime, timezone


# -------------------- ASSIGNMENT --------------------

class Assignment(db.Model):
    __tablename__ = "assignments"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    level = db.Column(db.Integer, nullable=False)
    deadline = db.Column(db.DateTime)

    allow_multiple_attempts = db.Column(db.Boolean, default=False)

    class_id = db.Column(db.Integer, db.ForeignKey("coaching_classes.id", ondelete="SET NULL"), nullable=True, index=True)
    coaching_class = db.relationship("CoachingClass", backref="assignments")

    @property
    def class_name(self):
        return self.coaching_class.class_name if self.coaching_class else None

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), index=True)
    tutor = db.relationship("User")


# -------------------- QUESTION --------------------

class Question(db.Model):
    __tablename__ = "questions"

    id = db.Column(db.Integer, primary_key=True)
    text = db.Column(db.Text, nullable=False)

    marks = db.Column(db.Float, default=1.0)
    negative_marks = db.Column(db.Float, default=0.0)

    assignment_id = db.Column(
        db.Integer,
        db.ForeignKey("assignments.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    assignment = db.relationship("Assignment", backref="questions")

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )


# -------------------- ANSWER OPTION --------------------

class AnswerOption(db.Model):
    __tablename__ = "answer_options"

    id = db.Column(db.Integer, primary_key=True)
    option_text = db.Column(db.String(255), nullable=False)
    is_correct = db.Column(db.Boolean, default=False)

    question_id = db.Column(
        db.Integer,
        db.ForeignKey("questions.id", ondelete="CASCADE"),
        nullable=False
    )

    question = db.relationship("Question", backref="options")


# -------------------- Assignment Score --------------------

class AssignmentAttempt(db.Model):
    __tablename__ = "assignment_attempts"

    id = db.Column(db.Integer, primary_key=True)

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    assignment_id = db.Column(
        db.Integer,
        db.ForeignKey("assignments.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    attempt_number = db.Column(db.Integer, default=1)

    score = db.Column(db.Float, nullable=False)
    max_score = db.Column(db.Float, nullable=False)

    percentage = db.Column(db.Float)

    attempted_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    # Relationships
    student = db.relationship("User", backref="assignment_attempts")
    assignment = db.relationship("Assignment", backref="attempts")

