# controllers/celery/celery_schedule.py

from celery.schedules import crontab
from flask import current_app as app

from celery.tasks import (
    monthly_fee_reminder,
    monthly_performance_report
)

celery_app = app.extensions["celery"]


@celery_app.on_after_configure.connect
def setup_periodic_tasks(sender, **kwargs):

    # LAST DAY OF MONTH → Fee Reminder
    sender.add_periodic_task(
        crontab(hour=10, minute=0, day_of_month='last'),
        monthly_fee_reminder.s(),
        name="monthly fee reminder"
    )

    # 1st DAY → Performance Report
    sender.add_periodic_task(
        crontab(hour=10, minute=0, day_of_month=1),
        monthly_performance_report.s(),
        name="monthly performance report"
    )
