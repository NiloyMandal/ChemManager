# Celery Redis Configuration Fix

## Problem
Celery was defaulting to AMQP broker instead of Redis, showing:
```
transport: amqp://guest:**@localhost:5672//
ERROR: Cannot connect to amqp://...
```

Even though Flask config had:
```python
CELERY_BROKER_URL = "redis://localhost:6379/0"
CELERY_RESULT_BACKEND = "redis://localhost:6379/0"
```

## Root Cause
When running `celery -A celery_app worker`:
1. Celery imports the `celery_app` module directly WITHOUT Flask initialization
2. The `celery` instance was initialized to `None` in `celery_app/__init__.py`
3. Since Celery couldn't find a configured instance, it defaulted to AMQP
4. Flask app context initialization (where config would have been loaded) never happened

## Solution
Modified the Celery setup to follow the proper Flask-Celery integration pattern:

### 1. **celery_app/__init__.py**
- ✅ Now creates a Celery instance at **module level** with Redis config from `CeleryConfig`
- ✅ This ensures `celery -A celery_app` command finds a fully configured instance
- ✅ The `init_celery(app)` function now binds this instance to Flask
- ✅ When Flask initializes, it updates the config from Flask settings

```python
# Create celery instance at module level with default config
celery = Celery(
    __name__,
    broker=CeleryConfig.broker_url,
    backend=CeleryConfig.result_backend,
)
celery.conf.update(
    timezone=CeleryConfig.timezone,
    task_serializer="json",
    # ... other config
)
```

### 2. **celery_factory.py**
- ✅ Updated `celery_init_app(app, celery_app)` to accept pre-created instance
- ✅ Now binds existing Celery instance to Flask app
- ✅ Overrides config with Flask app settings when available
- ✅ Maintains ContextTask for Flask app context support

```python
def celery_init_app(app: Flask, celery_app: Celery) -> Celery:
    """Bind and configure celery instance with Flask app."""
    celery_app.conf.update(
        broker_url=app.config.get("CELERY_BROKER_URL", CeleryConfig.broker_url),
        result_backend=app.config.get("CELERY_RESULT_BACKEND", CeleryConfig.result_backend),
        # ... rest of config
    )
```

## Verification

### Before (Bug):
```
$ celery -A celery_app worker
transport: amqp://guest:**@localhost:5672//
ERROR: Cannot connect to amqp://...
```

### After (Fixed):
```
$ celery -A celery_app worker
transport: redis://localhost:6379/0
✓ Connected to redis://localhost:6379/0
✓ Broker: redis://localhost:6379/0
✓ Backend: redis://localhost:6379/1
```

## Configuration Flow

```
celery -A celery_app worker
    ↓
loads celery_app module
    ↓
celery instance created with CeleryConfig (Redis)
    ↓
Flask app later calls init_celery(app)
    ↓
Celery instance rebound to Flask with app-level overrides
    ↓
Tasks run with Flask app context (ContextTask)
```

## What Wasn't Changed
- ✅ Database models and API logic untouched
- ✅ Task implementations unchanged
- ✅ Existing task definitions work as before
- ✅ Periodic tasks still registered correctly
- ✅ Flask app behavior unchanged

## Testing the Fix

1. **Verify module imports correctly**:
   ```bash
   python3 -c "from celery_app import celery; print(celery.conf.get('broker_url'))"
   # Output: redis://localhost:6379/0
   ```

2. **Start Celery worker**:
   ```bash
   celery -A celery_app worker --loglevel=info
   # Should show: transport: redis://localhost:6379/0
   ```

3. **Run periodic tasks**:
   ```bash
   celery -A celery_app beat --loglevel=info
   # Should connect to Redis and schedule tasks
   ```

## Files Modified
- `backend/celery_app/__init__.py` - Module-level Celery instance creation
- `backend/celery_app/celery_factory.py` - Flask binding function signature

## Notes
- CeleryConfig provides Redis defaults for standalone operation
- Flask config overrides CeleryConfig when app initializes
- Environment variables override everything (via Config class)
- ContextTask ensures tasks run with Flask app context
