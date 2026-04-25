from datetime import datetime, timedelta, timezone
import logging

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30), name="IST")
IST_TIMEZONE_NAMES = {"Asia/Kolkata", "IST"}


def is_ist_timezone_name(value):
    return value in IST_TIMEZONE_NAMES


def classify_timezone_warnings(system_tz, app_tz, celery_tz=None, celery_enable_utc=None):
    warnings = []

    if app_tz == "Not configured":
        warnings.append("⚠️ App TIMEZONE config not set in config.py")
    elif not is_ist_timezone_name(app_tz):
        warnings.append(f"⚠️ App TIMEZONE is '{app_tz}', expected 'Asia/Kolkata' or 'IST'")

    if system_tz == "Not set":
        if not is_ist_timezone_name(app_tz):
            warnings.append("⚠️ System TZ environment variable not set (should be 'Asia/Kolkata')")
    elif not is_ist_timezone_name(system_tz):
        warnings.append(f"⚠️ System TZ is '{system_tz}', expected 'Asia/Kolkata' or 'IST'")

    if celery_tz is not None:
        if celery_tz in {"Not set", "Not configured"}:
            warnings.append("⚠️ Celery timezone not configured (should be 'Asia/Kolkata')")
        elif celery_tz != "Asia/Kolkata":
            warnings.append(f"⚠️ Celery timezone is '{celery_tz}', expected 'Asia/Kolkata'")

    if celery_enable_utc is not None and not celery_enable_utc:
        warnings.append("⚠️ Celery enable_utc is False (should be True for UTC-aware operations)")

    return warnings


def ensure_utc(dt):
    if dt is None:
        return None
    if isinstance(dt, datetime):
        if dt.tzinfo is None:
            return dt.replace(tzinfo=IST).astimezone(timezone.utc)
        return dt.astimezone(timezone.utc)
    return dt


def to_ist(dt):
    if not dt:
        return "N/A"
    utc_dt = ensure_utc(dt)
    ist_dt = utc_dt.astimezone(IST)
    return ist_dt.strftime("%d %b %Y, %I:%M %p IST")


def to_ist_iso(dt):
    if not dt:
        return None
    utc_dt = ensure_utc(dt)
    ist_dt = utc_dt.astimezone(IST)
    return ist_dt.isoformat()


def parse_datetime_string(dt_string):
    """
    Parse an ISO datetime string and convert to UTC.
    
    Handles:
    - ISO strings with timezone info (returns as-is in UTC)
    - ISO strings without timezone info (assumes IST)
    - Logs the conversion for debugging
    
    Args:
        dt_string: ISO datetime string (e.g., "2026-04-24T12:00:00" or "2026-04-24T12:00:00+05:30")
        
    Returns:
        datetime object in UTC, or None if parsing fails
        
    Raises:
        ValueError: if string cannot be parsed
    """
    if not dt_string:
        return None
    
    if isinstance(dt_string, datetime):
        # Already a datetime object
        result = ensure_utc(dt_string)
        logger.debug(f"DateTime input (object): {dt_string} (tzinfo={dt_string.tzinfo}) → {result} UTC")
        return result
    
    try:
        # Try parsing ISO format
        dt = datetime.fromisoformat(dt_string)
        result = ensure_utc(dt)
        
        # Log with details for debugging timezone issues
        tz_info = dt.tzinfo if dt.tzinfo else "naive (assumed IST)"
        logger.debug(f"DateTime input (string): '{dt_string}' (tz={tz_info}) → {result} UTC")
        
        return result
    except ValueError as e:
        logger.error(f"Failed to parse datetime string '{dt_string}': {e}")
        raise ValueError(f"Invalid ISO datetime format: {dt_string}") from e


def log_datetime_conversion(field_name, input_value, output_utc_value, context=""):
    """
    Log a datetime conversion for debugging timezone issues.
    
    Args:
        field_name: Name of the field being converted (e.g., "scheduled_at")
        input_value: Original input value
        output_utc_value: Converted UTC value
        context: Additional context (e.g., endpoint, user_id)
    """
    input_str = str(input_value) if input_value else "None"
    output_str = str(output_utc_value) if output_utc_value else "None"
    logger.info(f"TZ_CONVERSION: {field_name} | input={input_str} | output={output_str} | {context}")


def get_datetime_with_tz_info(dt):
    """
    Get a string representation of a datetime with timezone info.
    Useful for debugging and validation.
    
    Args:
        dt: datetime object
        
    Returns:
        String showing datetime in both UTC and IST
    """
    if not dt:
        return "None"
    
    utc_dt = ensure_utc(dt)
    ist_dt = utc_dt.astimezone(IST)
    
    return f"UTC: {utc_dt.isoformat()} | IST: {ist_dt.isoformat()}"
