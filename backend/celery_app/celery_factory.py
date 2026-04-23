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
    task_default_queue = "default"


def _get_flask_app() -> Flask:
    """Get or create Flask app for Celery worker context.
    
    This lazily imports the Flask app when tasks run in worker mode
    (i.e., when celery -A celery_app worker is called without Flask initialization).
    """
    # Import here to avoid circular imports
    # Use relative import since we're in celery_app package
    import sys
    import os
    from pathlib import Path
    
    # Add the backend directory to Python path
    backend_dir = Path(__file__).parent.parent
    if str(backend_dir) not in sys.path:
        sys.path.insert(0, str(backend_dir))
    
    # Now import the app module
    import app
    from config import Config
    
    app_instance = app.create_app(Config)
    return app_instance


class FlaskContextTask(Task):
    """Celery task that runs with Flask app context.
    
    This task class is set on the celery instance before tasks are imported.
    The flask_app attribute is set when init_celery is called by Flask.
    If flask_app is None (worker mode), it creates one lazily.
    """
    abstract = True
    flask_app = None

    def __call__(self, *args: object, **kwargs: object) -> object:
        # Use explicitly set app if available (normal Flask initialization)
        app = self.flask_app
        
        # Lazy load app if running in worker mode without Flask
        if app is None:
            app = _get_flask_app()
        
        # Run task within Flask app context
        with app.app_context():
            return self.run(*args, **kwargs)


def celery_init_app(app: Flask, celery_app: Celery) -> Celery:
    """Bind and configure celery instance with Flask app.
    
    Args:
        app: Flask application instance
        celery_app: Pre-configured Celery instance
        
    Returns:
        Configured Celery instance bound to Flask
    """
    # Update Celery configuration from Flask config
    celery_app.conf.update(
        broker_url=app.config.get("CELERY_BROKER_URL", CeleryConfig.broker_url),
        result_backend=app.config.get("CELERY_RESULT_BACKEND", CeleryConfig.result_backend),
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
    )

    # Set the Flask app on the Task class so tasks can access app context
    celery_app.Task.flask_app = app
    
    # Store celery in Flask extensions
    app.extensions["celery"] = celery_app

    # Register periodic tasks
    try:
        from .celery_schedule import register_periodic_tasks
        register_periodic_tasks(celery_app)
    except ImportError:
        pass

    return celery_app


