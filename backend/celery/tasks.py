# controllers/celery/tasks.py

from celery import shared_task
from sqlalchemy.orm import joinedload

from celery.services.email_service import send_email
from celery.services.fee_service import (
    get_pending_fees,
    build_fee_email
)
from celery.services.performance_service import (
    get_current_month_performances,
    build_performance_email
)

from models.user import User


# =====================================================
# MONTHLY FEE REMINDER (LAST DAY OF MONTH)
# =====================================================

@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 3}
)
def monthly_fee_reminder(self):

    fees = get_pending_fees()

    for fee in fees:
        student = fee.student

        if not student:
            continue

        content = build_fee_email(student, fee)

        # Send to student
        if student.email:
            send_email(student.email, "Monthly Fee Reminder", content)

        # Send to parent as well
        parent = student.parent
        if parent and parent.email:
            send_email(parent.email, "Monthly Fee Reminder", content)


# =====================================================
# MONTHLY PERFORMANCE REPORT (1st DAY)
# =====================================================

@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 3}
)
def monthly_performance_report(self):

    performances = get_current_month_performances()

    for perf in performances:
        student = perf.student

        if not student:
            continue

        parent = student.parent

        if not parent or not parent.email:
            continue

        content = build_performance_email(student, perf)

        send_email(
            parent.email,
            "Monthly Performance Report",
            content
        )
