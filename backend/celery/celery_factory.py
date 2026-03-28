from celery import Celery, Task
from flask import Flask

class CeleryConfig:
    broker_url = "redis://localhost:6379/0"
    result_backend = "redis://localhost:6379/1"
    timezone = "Asia/Kolkata"
    enable_utc = True
    task_serializer = "json"
    accept_content = ["json"]
    result_serializer = "json"
    task_track_started = True
    task_reject_on_worker_lost = True


def _make_context_task(app: Flask, base_task: type[Task]) -> type[Task]:
    class FlaskContextTask(base_task):
        abstract = True

        def __call__(self, *args: object, **kwargs: object) -> object:
            with app.app_context():
                return self.run(*args, **kwargs)

    return FlaskContextTask


def celery_init_app(app: Flask) -> Celery:
    celery_app = Celery(
        app.import_name,
        broker=app.config.get("CELERY_BROKER_URL", CeleryConfig.broker_url),
        backend=app.config.get("CELERY_RESULT_BACKEND", CeleryConfig.result_backend),
    )

    celery_app.conf.update(
        timezone=app.config.get("CELERY_TIMEZONE", CeleryConfig.timezone),
        enable_utc=app.config.get("CELERY_ENABLE_UTC", CeleryConfig.enable_utc),
        task_serializer=app.config.get("CELERY_TASK_SERIALIZER", CeleryConfig.task_serializer),
        accept_content=app.config.get("CELERY_ACCEPT_CONTENT", CeleryConfig.accept_content),
        result_serializer=app.config.get("CELERY_RESULT_SERIALIZER", CeleryConfig.result_serializer),
        task_track_started=app.config.get("CELERY_TASK_TRACK_STARTED", CeleryConfig.task_track_started),
        task_reject_on_worker_lost=app.config.get("CELERY_TASK_REJECT_ON_WORKER_LOST", CeleryConfig.task_reject_on_worker_lost),
    )

    celery_app.Task = _make_context_task(app, celery_app.Task)
    app.extensions["celery"] = celery_app

    try:
        from .celery_schedule import register_periodic_tasks
        register_periodic_tasks(celery_app)
    except ImportError:
        pass

    return celery_app

def create_celery(app: Flask) -> Celery:
    return celery_init_app(app)
