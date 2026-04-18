from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30), name="IST")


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
