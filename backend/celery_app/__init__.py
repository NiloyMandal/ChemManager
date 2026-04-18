"""Celery integration package for background task processing."""

from .celery_factory import celery_init_app, CeleryConfig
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
)

def init_celery(app):
    """Initialize celery with Flask app context and config."""
    celery_init_app(app, celery)
    # Import tasks after Celery is initialized so they are registered properly.
    from . import celery_tasks  # noqa: F401
    return celery


__all__ = ["celery", "init_celery"]