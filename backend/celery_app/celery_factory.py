import os
import ssl
from pathlib import Path

from celery import Celery, Task
from dotenv import load_dotenv
from flask import Flask

_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")


def _redis_ssl_options(url: str) -> dict | None:
    """Return Redis SSL config dict for rediss:// URLs when not already in query string."""
    if not url or not url.startswith("rediss://") or "ssl_cert_reqs" in url:
        return None
    mode = os.getenv("REDIS_SSL_CERT_REQS", "required").strip().lower()
    cert_map = {
        "none": ssl.CERT_NONE,
        "optional": ssl.CERT_OPTIONAL,
        "required": ssl.CERT_REQUIRED,
    }
    return {"ssl_cert_reqs": cert_map.get(mode, ssl.CERT_REQUIRED)}


class CeleryConfig:
    broker_url = (
        os.getenv("CELERY_BROKER_URL")
        or os.getenv("REDIS_URL")
        or "redis://localhost:6379/0"
    )
    result_backend = (
        os.getenv("CELERY_RESULT_BACKEND")
        or os.getenv("REDIS_URL")
        or "redis://localhost:6379/1"
    )
    timezone = os.getenv("TIMEZONE", "Asia/Kolkata")
    enable_utc = True
    task_serializer = "json"
    accept_content = ["json"]
    result_serializer = "json"
    task_track_started = True
    task_reject_on_worker_lost = True
    task_default_queue = "default"
    broker_connection_retry_on_startup = True
    broker_transport_options = {"socket_connect_timeout": 5, "socket_timeout": 5}


def _get_flask_app() -> Flask:
    """Get or create Flask app for Celery worker context.

    This lazily imports the Flask app when tasks run in worker mode
    (i.e., when celery -A celery_app worker is called without Flask initialization).
    """
    import sys

    if str(_BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(_BACKEND_DIR))

    import app
    from config import Config

    return app.create_app(Config)


class FlaskContextTask(Task):
    """Celery task that runs with Flask app context.

    This task class is set on the celery instance before tasks are imported.
    The flask_app attribute is set when init_celery is called by Flask.
    If flask_app is None (worker mode), it creates one lazily.
    """
    abstract = True
    flask_app = None

    def __call__(self, *args: object, **kwargs: object) -> object:
        app = self.flask_app
        if app is None:
            app = _get_flask_app()

        with app.app_context():
            return self.run(*args, **kwargs)


def celery_init_app(app: Flask, celery_app: Celery) -> Celery:
    """Bind and configure celery instance with Flask app."""
    broker_url = app.config.get("CELERY_BROKER_URL", CeleryConfig.broker_url)
    result_backend = app.config.get("CELERY_RESULT_BACKEND", CeleryConfig.result_backend)

    updates = dict(
        broker_url=broker_url,
        result_backend=result_backend,
        timezone=app.config.get("CELERY_TIMEZONE", CeleryConfig.timezone),
        enable_utc=app.config.get("CELERY_ENABLE_UTC", CeleryConfig.enable_utc),
        task_serializer=app.config.get("CELERY_TASK_SERIALIZER", CeleryConfig.task_serializer),
        accept_content=app.config.get("CELERY_ACCEPT_CONTENT", CeleryConfig.accept_content),
        result_serializer=app.config.get("CELERY_RESULT_SERIALIZER", CeleryConfig.result_serializer),
        task_track_started=app.config.get("CELERY_TASK_TRACK_STARTED", CeleryConfig.task_track_started),
        task_reject_on_worker_lost=app.config.get("CELERY_TASK_REJECT_ON_WORKER_LOST", CeleryConfig.task_reject_on_worker_lost),
        task_always_eager=app.config.get("CELERY_TASK_ALWAYS_EAGER", False),
        task_eager_propagates=app.config.get("CELERY_TASK_EAGER_PROPAGATES", False),
        task_default_queue=app.config.get("CELERY_DEFAULT_QUEUE", CeleryConfig.task_default_queue),
        broker_connection_retry_on_startup=app.config.get(
            "CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP",
            CeleryConfig.broker_connection_retry_on_startup,
        ),
        broker_transport_options=app.config.get(
            "CELERY_BROKER_TRANSPORT_OPTIONS",
            CeleryConfig.broker_transport_options,
        ),
    )

    broker_ssl = _redis_ssl_options(broker_url)
    if broker_ssl is not None:
        updates["broker_use_ssl"] = broker_ssl
    backend_ssl = _redis_ssl_options(result_backend)
    if backend_ssl is not None:
        updates["redis_backend_use_ssl"] = backend_ssl

    celery_app.conf.update(**updates)

    celery_app.Task.flask_app = app
    app.extensions["celery"] = celery_app

    try:
        from .celery_schedule import register_periodic_tasks
        register_periodic_tasks(celery_app)
    except ImportError:
        pass

    return celery_app
