# backend/celery/celery_schedule.py

from celery.schedules import crontab

from .celery_tasks import monthly_fee_reminder, monthly_performance_report


def register_periodic_tasks(celery_app):
    """Register periodic Celery beat schedules for the application."""
    beat_schedule = celery_app.conf.get("beat_schedule", {}) or {}

    beat_schedule.update(
        {
            "monthly_fee_reminder": {
                "task": monthly_fee_reminder.name,
                "schedule": crontab(hour=10, minute=0, day_of_month="28,29,30,31"),
                "options": {"queue": "default"},
            },
            "monthly_performance_report": {
                "task": monthly_performance_report.name,
                "schedule": crontab(hour=10, minute=0, day_of_month=1),
                "options": {"queue": "default"},
            },
        }
    )

    celery_app.conf.beat_schedule = beat_schedule

