"""Celery integration package for background task processing."""

from .celery_factory import celery_init_app

celery = None

def init_celery(app):
    global celery
    if celery is None:
        celery = celery_init_app(app)
        # Import tasks after Celery is initialized so they are registered properly.
        from . import celery_tasks  # noqa: F401
    return celery


__all__ = ["celery", "init_celery"]