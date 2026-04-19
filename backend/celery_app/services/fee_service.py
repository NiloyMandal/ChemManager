# controllers/celery/services/fee_service.py

from html import escape
from models.fee import Fee
from sqlalchemy.orm import joinedload


def get_pending_fees():
    """
    Fetch only relevant fee records (optimized)
    """
    return (
        Fee.query
        .options(joinedload(Fee.student))
        .filter(Fee.status.in_(["unpaid", "partial"]))
        .all()
    )


def build_fee_email(student, fee):

    return f"""
    <h2>Monthly Fee Reminder</h2>

    <p>Dear {escape(student.name or "")},</p>

    <p>Your fee status is <b>{escape((fee.status or "").upper())}</b>.</p>

    <ul>
        <li>Total Amount: ₹{fee.total_amount}</li>
        <li>Paid Amount: ₹{fee.paid_amount_calculated}</li>
        <li>Remaining Amount: ₹{fee.remaining_amount}</li>
    </ul>

    <p>Please clear the dues at the earliest.</p>

    <br>
    <p><i>This is an automated message.</i></p>
    """
