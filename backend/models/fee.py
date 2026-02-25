from backend.extensions import db
from datetime import datetime, timezone
from sqlalchemy import Enum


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
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    student = db.relationship("User", backref="fees")

    # Relationship with Payment
    payments = db.relationship(
        "Payment",
        backref="fee",
        cascade="all, delete-orphan",
        lazy=True
    )


# -------------------- PAYMENTS --------------------

class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)

    amount = db.Column(db.Float, nullable=False)

    paid_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    recorded_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    fee_id = db.Column(
        db.Integer,
        db.ForeignKey("fees.id"),
        nullable=False,
        index=True
    )
