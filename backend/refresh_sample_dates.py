"""
Refresh sample-data dates so the seeded demo data never looks "expired".

`seed_sample_data.py` generates every date relative to the moment it runs.
Once the database gets old, deadlines, meetings, fees and availability slots
all end up in the past. This script moves every seeded row forward by the
whole number of days since the last seed/refresh, so relative spacing is kept
(past stays past, upcoming becomes upcoming again).

Rules:
  * Only rows created on/before the anchor (the seed or last refresh time)
    are shifted. Rows created later through the app are left untouched.
  * The shift is a whole number of days, so DATE and DATETIME columns stay
    consistent with each other.
  * Meetings that were only auto-marked "completed" because their time had
    passed are set back to "scheduled" if they are now in the future.
  * The new anchor is saved in instance/.sample_dates_anchor, so running the
    script again never shifts the same data twice.

Usage:
    cd backend
    python refresh_sample_dates.py --dry-run   # preview, no changes saved
    python refresh_sample_dates.py             # apply
"""

import argparse
import os
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.types import TypeDecorator

from app import create_app
from extensions import db
import models  # noqa: F401  (registers all mappers)
from models import Meeting, User

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
ANCHOR_FILE = os.path.join(BASE_DIR, "instance", ".sample_dates_anchor")

# Seeding takes a few seconds; rows created within this window after the
# anchor still count as seeded.
SEED_WINDOW = timedelta(hours=1)

# Tables with no created_at column: gate on the value of this column instead.
VALUE_GATED = {
    "payments": "paid_at",
    "assignment_attempts": "attempted_at",
    "experiment_attempts": "started_at",
    "performances": "last_updated",
}

# Columns that record when something happened (login, reply, grading...).
# A value after the cutoff is a real action taken in the app, so even inside a
# seeded row it is only shifted if it predates the cutoff.
EVENT_COLUMNS = {
    "logged_at", "replied_at", "graded_at", "submitted_at",
    "sent_at", "last_updated", "paid_at", "attempted_at", "started_at",
}

# Tables where any row whose value is already in the past gets shifted
# (these hold future-facing slots and have no creation timestamp).
EXPIRED_GATED = {
    "tutor_availability": "available_from",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _naive_utc(value):
    """Turn a datetime/date into a naive-UTC datetime so it can be compared."""
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value
    if isinstance(value, date):
        return datetime.combine(value, datetime.min.time())
    return None


def _python_type(column):
    col_type = column.type
    if isinstance(col_type, TypeDecorator):
        col_type = col_type.impl
    try:
        return col_type.python_type
    except NotImplementedError:
        return None


def _date_columns(mapper):
    """Return attribute keys for every Date/DateTime column of a mapper."""
    keys = []
    for attr in mapper.column_attrs:
        column = attr.columns[0]
        if _python_type(column) in (datetime, date):
            keys.append(attr.key)
    return keys


def _read_anchor():
    """Return the time of the last seed/refresh as naive UTC."""
    seed_time = _naive_utc(db.session.query(func.min(User.created_at)).scalar())
    stored = None
    if os.path.exists(ANCHOR_FILE):
        with open(ANCHOR_FILE, encoding="utf-8") as fh:
            raw = fh.read().strip()
        if raw:
            stored = _naive_utc(datetime.fromisoformat(raw))
    # If the DB was freshly re-seeded after the last refresh, the seed time is newer.
    candidates = [a for a in (stored, seed_time) if a is not None]
    return max(candidates) if candidates else None


def _write_anchor(anchor):
    os.makedirs(os.path.dirname(ANCHOR_FILE), exist_ok=True)
    with open(ANCHOR_FILE, "w", encoding="utf-8") as fh:
        fh.write(anchor.isoformat())


def _is_seeded(table, row, cutoff, now):
    """Decide whether a row belongs to the seeded/refreshed data set."""
    if hasattr(row, "created_at") and table not in VALUE_GATED:
        created = _naive_utc(row.created_at)
        return created is None or created <= cutoff
    if table in VALUE_GATED:
        value = _naive_utc(getattr(row, VALUE_GATED[table]))
        return value is not None and value <= cutoff
    if table in EXPIRED_GATED:
        value = _naive_utc(getattr(row, EXPIRED_GATED[table]))
        return value is not None and value < now
    # Unknown table without creation info: leave it alone.
    return False


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def refresh_sample_dates(dry_run=False):
    app = create_app()
    with app.app_context():
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        anchor = _read_anchor()
        if anchor is None:
            print("No users found - nothing to refresh. Run the seed scripts first.")
            return

        offset_days = (now - anchor).days
        print(f"Anchor (last seed/refresh): {anchor:%Y-%m-%d %H:%M:%S} UTC")
        print(f"Now:                        {now:%Y-%m-%d %H:%M:%S} UTC")
        print(f"Shift:                      +{offset_days} days\n")

        if offset_days <= 0:
            print("Data is already current - nothing to shift.")
            return

        offset = timedelta(days=offset_days)
        cutoff = anchor + SEED_WINDOW
        shifted_meetings = []
        summary = []

        for mapper in sorted(db.Model.registry.mappers, key=lambda m: m.local_table.name):
            model = mapper.class_
            table = mapper.local_table.name
            cols = _date_columns(mapper)
            if not cols:
                continue

            shifted = skipped = 0
            for row in model.query.all():
                if not _is_seeded(table, row, cutoff, now):
                    skipped += 1
                    continue
                for col in cols:
                    value = getattr(row, col)
                    if value is None:
                        continue
                    if col in EVENT_COLUMNS and _naive_utc(value) > cutoff:
                        continue
                    setattr(row, col, value + offset)
                shifted += 1
                if isinstance(row, Meeting):
                    shifted_meetings.append(row)

            summary.append((table, shifted, skipped))

        # Restore meetings that were only auto-completed because time passed.
        restored = 0
        for m in shifted_meetings:
            if m.status != "completed":
                continue
            end = _naive_utc(m.scheduled_at) + timedelta(minutes=m.duration_minutes or 15)
            if end > now:
                m.status = "scheduled"
                restored += 1

        print(f"{'table':<24}{'shifted':>9}{'skipped':>9}")
        print("-" * 42)
        for table, shifted, skipped in summary:
            print(f"{table:<24}{shifted:>9}{skipped:>9}")
        print(f"\nMeetings restored to 'scheduled': {restored}")

        if dry_run:
            db.session.rollback()
            print("\n[dry-run] No changes saved.")
            return

        db.session.commit()
        _write_anchor(now)
        print(f"\n✅ Dates refreshed. New anchor saved to {ANCHOR_FILE}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--dry-run", action="store_true", help="Preview changes without saving.")
    args = parser.parse_args()
    refresh_sample_dates(dry_run=args.dry_run)
