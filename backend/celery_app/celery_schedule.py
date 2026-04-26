# backend/celery/celery_schedule.py

from celery.schedules import crontab

from .celery_tasks import (
    monthly_fee_reminder,
    monthly_performance_report,
    send_assignment_reminders,
    send_class_reminders,
    send_meeting_reminders,
)


def register_periodic_tasks(celery_app):
    """Register periodic Celery beat schedules for the application."""
    beat_schedule = celery_app.conf.get("beat_schedule", {}) or {}

    beat_schedule.update(
        {
            "monthly_fee_reminder": {
                "task": monthly_fee_reminder.name,
                # Run on the 1st of every month at 09:00 IST
                "schedule": crontab(day_of_month=1, hour=9, minute=0),
                "options": {"queue": "default"},
            },
            "monthly_performance_report": {
                "task": monthly_performance_report.name,
                # Run on the 1st of every month at 09:00 IST
                "schedule": crontab(day_of_month=1, hour=9, minute=0),
                "options": {"queue": "default"},
            },
            "assignment_deadline_reminder": {
                "task": send_assignment_reminders.name,
                "schedule": crontab(minute="*/5"),
                "options": {"queue": "default"},
            },
            "class_reminder": {
                "task": send_class_reminders.name,
                "schedule": crontab(minute="*/5"),
                "options": {"queue": "default"},
            },
            "meeting_reminder": {
                "task": send_meeting_reminders.name,
                "schedule": crontab(minute="*/5"),
                "options": {"queue": "default"},
            },
        }
    )

    celery_app.conf.beat_schedule = beat_schedule

