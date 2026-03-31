"""Celery integration package for background task processing."""

from app import create_app   # make sure this exists
from celery_app.celery_factory import celery_init_app

# Create Flask app
flask_app = create_app()

# Initialize Celery
celery = celery_init_app(flask_app)

# IMPORTANT: import tasks so they register
from . import celery_tasks  # noqa

__all__ = ["celery"]