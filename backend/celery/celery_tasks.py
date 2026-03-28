# backend/celery/tasks.py

import logging
from celery import shared_task

from .services.email_service import send_email
from .services.fee_service import (
    get_pending_fees,
    build_fee_email,
)
from .services.performance_service import (
    get_current_month_performances,
    build_performance_email,
)

logger = logging.getLogger(__name__)


# =====================================================
# MONTHLY FEE REMINDER (LAST DAY OF MONTH)
# =====================================================

@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 3},
)
def monthly_fee_reminder(self):
    logger.info("Running monthly fee reminder task")

    fees = get_pending_fees()

    for fee in fees:
        student = getattr(fee, "student", None)
        if not student:
            logger.warning("Skipping fee record without student")
            continue

        content = build_fee_email(student, fee)

        if student.email:
            send_email(student.email, "Monthly Fee Reminder", content)

        parent = getattr(student, "parent", None)
        if parent and getattr(parent, "email", None):
            send_email(parent.email, "Monthly Fee Reminder", content)


# =====================================================
# MONTHLY PERFORMANCE REPORT (1st DAY)
# =====================================================

@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 3},
)
def monthly_performance_report(self):
    logger.info("Running monthly performance report task")

    performances = get_current_month_performances()

    for perf in performances:
        student = getattr(perf, "student", None)
        if not student:
            logger.warning("Skipping performance record without student")
            continue

        parent = getattr(student, "parent", None)
        if not parent or not getattr(parent, "email", None):
            logger.warning("Skipping performance report due to missing parent email")
            continue

        content = build_performance_email(student, perf)
        send_email(parent.email, "Monthly Performance Report", content)
