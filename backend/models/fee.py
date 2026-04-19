from extensions import db
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import Enum, CheckConstraint
from sqlalchemy.sql import func


# -------------------- FEES --------------------

class Fee(db.Model):
    __tablename__ = "fees"

    id = db.Column(db.Integer, primary_key=True)

    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    paid_amount = db.Column(db.Numeric(10, 2), default=0)

    status = db.Column(
        Enum("paid", "partial", "unpaid", name="fee_status"),
        default="unpaid",
        nullable=False
    )

    due_date = db.Column(db.DateTime, nullable=True)

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    student_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    student = db.relationship("User", backref="fees")

    payments = db.relationship(
        "Payment",
        backref="fee",
        cascade="all, delete-orphan",
        lazy=True
    )

    __table_args__ = (
        CheckConstraint('paid_amount <= total_amount',
                        name='check_paid_not_exceed'),
    )

    # --------------------
    # Computed Properties
    # --------------------

    @property
    def fee_id(self):
        return self.id

    @property
    def student_name(self):
        return self.student.name if self.student else None

    @property
    def paid_amount_calculated(self):
        return sum((p.amount for p in self.payments), Decimal("0.00"))

    @property
    def remaining_amount(self):
        return self.total_amount - self.paid_amount_calculated

    @property
    def last_payment_date(self):
        if self.payments:
            latest = max(self.payments, key=lambda p: p.paid_at)
            return latest.paid_at
        return None

    @property
    def is_overdue(self):
        if self.due_date and self.status != "paid":
            now = datetime.now(timezone.utc)
            due = self.due_date
            # SQLite stores naive datetimes, so make them comparable
            if due.tzinfo is None:
                due = due.replace(tzinfo=timezone.utc)
            return now > due
        return False


# -------------------- PAYMENTS --------------------

class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)

    amount = db.Column(db.Numeric(10, 2), nullable=False)

    paid_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    recorded_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False
    )

    fee_id = db.Column(
        db.Integer,
        db.ForeignKey("fees.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    @property
    def payment_id(self):
        return self.id

