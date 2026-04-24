"""Celery integration package for background task processing."""

from .celery_factory import celery_init_app, CeleryConfig, FlaskContextTask
from celery import Celery

# Create celery instance at module level with default config
# This ensures celery-A command line works correctly
celery = Celery(
    __name__,
    broker=CeleryConfig.broker_url,
    backend=CeleryConfig.result_backend,
)
celery.conf.update(
    timezone=CeleryConfig.timezone,
    enable_utc=CeleryConfig.enable_utc,
    task_serializer=CeleryConfig.task_serializer,
    accept_content=CeleryConfig.accept_content,
    result_serializer=CeleryConfig.result_serializer,
    task_track_started=CeleryConfig.task_track_started,
    task_reject_on_worker_lost=CeleryConfig.task_reject_on_worker_lost,
    task_default_queue=CeleryConfig.task_default_queue,
)

# Set the custom Task class BEFORE importing tasks
# This ensures tasks have Flask app context support when they run
celery.Task = FlaskContextTask

# Import tasks early so they are registered when celery -A command is used
from . import celery_tasks  # noqa: F401, E402
from .celery_schedule import register_periodic_tasks  # noqa: E402

# Register beat schedule on the module-level app so CLI startup paths like
# `celery -A celery_app beat` load periodic tasks without Flask init.
register_periodic_tasks(celery)

def init_celery(app):
    """Initialize celery with Flask app context and config."""
    celery_init_app(app, celery)
    return celery


__all__ = ["celery", "init_celery"]