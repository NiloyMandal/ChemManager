"""
DateTime validation schemas for ChemManager.

This module provides Marshmallow fields and schemas for handling datetime inputs.
All datetime inputs are assumed to be in IST (Asia/Kolkata) timezone unless explicitly
marked as UTC with timezone info.

Pattern:
- Input: ISO string in IST or UTC (e.g., "2026-04-24T12:00:00" or "2026-04-24T12:00:00+05:30")
- Processing: Convert to UTC
- Storage: UTC datetime in database
- Display: Frontend converts to IST for user display
"""

from marshmallow import Schema, fields, ValidationError, pre_load, post_load
from datetime import datetime, timezone, timedelta
import logging

logger = logging.getLogger(__name__)

IST = timezone(timedelta(hours=5, minutes=30), name="IST")


class DateTimeField(fields.Field):
    """
    Custom DateTime field that:
    - Accepts ISO format strings with or without timezone info
    - Assumes naive datetimes are in IST
    - Returns timezone-aware UTC datetime
    - Logs conversions for debugging
    """
    
    def _deserialize(self, value, attr, data, **kwargs):
        """Deserialize ISO datetime string to UTC datetime object."""
        if not value:
            return None
        
        if isinstance(value, datetime):
            # Already a datetime object
            dt = value
        elif isinstance(value, str):
            try:
                # Try parsing ISO format
                dt = datetime.fromisoformat(value)
            except ValueError:
                raise ValidationError(f"Invalid ISO datetime format: {value}")
        else:
            raise ValidationError(f"DateTime must be string or datetime object, got {type(value)}")
        
        # Convert to UTC
        if dt.tzinfo is None:
            # Naive datetime assumed to be IST
            utc_dt = dt.replace(tzinfo=IST).astimezone(timezone.utc)
            logger.debug(f"DateTimeField: Naive input '{value}' (assumed IST) → {utc_dt} UTC")
        else:
            # Timezone-aware, convert to UTC
            utc_dt = dt.astimezone(timezone.utc)
            logger.debug(f"DateTimeField: TZ-aware input '{value}' ({dt.tzinfo}) → {utc_dt} UTC")
        
        return utc_dt
    
    def _serialize(self, value, attr, obj, **kwargs):
        """Serialize UTC datetime to ISO string."""
        if not value:
            return None
        
        if isinstance(value, datetime):
            return value.isoformat()
        
        return str(value)


class MeetingDateTimeSchema(Schema):
    """Schema for meeting scheduling input with datetime validation."""
    
    scheduled_at = DateTimeField(
        required=True,
        metadata={"description": "Meeting time (IST) in ISO format, e.g., '2026-04-24T14:30:00'"}
    )


class TaskDateTimeSchema(Schema):
    """Schema for task/AI plan datetime input."""
    
    start_datetime = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Task start time (IST) in ISO format"}
    )
    end_datetime = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Task end time (IST) in ISO format"}
    )


class AssignmentDateTimeSchema(Schema):
    """Schema for assignment deadline input."""
    
    deadline = DateTimeField(
        required=True,
        metadata={"description": "Assignment deadline (IST) in ISO format, e.g., '2026-05-01T18:00:00'"}
    )


class FeePaymentDateTimeSchema(Schema):
    """Schema for fee due date and payment time input."""
    
    due_date = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Fee due date (IST) in ISO format"}
    )
    paid_at = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Payment timestamp (IST) in ISO format"}
    )


class ScheduleDateTimeSchema(Schema):
    """Schema for weekly schedule with start/end times."""
    
    # Note: schedule times are typically stored as strings (HH:MM format)
    # Use DateTimeField only if storing as datetime objects
    time_start = fields.String(required=True, metadata={"description": "Start time in HH:MM format"})
    time_end = fields.String(required=True, metadata={"description": "End time in HH:MM format"})


class ExperimentDateTimeSchema(Schema):
    """Schema for experiment attempt timestamps."""
    
    started_at = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Experiment start time (IST) in ISO format"}
    )
    submitted_at = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Submission time (IST) in ISO format"}
    )
    graded_at = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Grading time (IST) in ISO format"}
    )


class AttendanceSessionDateTimeSchema(Schema):
    """Schema for attendance session timestamps."""
    
    start_time = DateTimeField(
        required=True,
        metadata={"description": "Session start time (IST) in ISO format"}
    )
    expiry_time = DateTimeField(
        required=True,
        metadata={"description": "Session expiry time (IST) in ISO format"}
    )


class DoubSessionDateTimeSchema(Schema):
    """Schema for doubt/QA timestamps."""
    
    replied_at = DateTimeField(
        required=False,
        allow_none=True,
        metadata={"description": "Reply timestamp (IST) in ISO format"}
    )


# =====================================================
# Helper Functions
# =====================================================

def validate_datetime_range(start_dt, end_dt, field_name=""):
    """
    Validate that start_dt is before end_dt.
    
    Args:
        start_dt: Start datetime in UTC
        end_dt: End datetime in UTC
        field_name: Field name for error message
        
    Raises:
        ValidationError: if start_dt >= end_dt
    """
    if start_dt and end_dt and start_dt >= end_dt:
        raise ValidationError(
            f"{field_name} start time must be before end time. "
            f"Got start={start_dt}, end={end_dt}"
        )


def validate_datetime_not_past(dt, field_name=""):
    """
    Validate that datetime is not in the past.
    
    Args:
        dt: Datetime in UTC
        field_name: Field name for error message
        
    Raises:
        ValidationError: if dt is before now
    """
    if dt:
        now_utc = datetime.now(timezone.utc)
        if dt < now_utc:
            raise ValidationError(
                f"{field_name} cannot be in the past. Got {dt}, now is {now_utc}"
            )


def datetime_utc_to_ist_str(dt_utc):
    """
    Convert UTC datetime to IST string for display.
    
    Args:
        dt_utc: Timezone-aware datetime in UTC
        
    Returns:
        String in format "2026-04-24 14:30:00 IST"
    """
    if not dt_utc:
        return "N/A"
    
    ist_dt = dt_utc.astimezone(IST)
    return ist_dt.strftime("%Y-%m-%d %H:%M:%S IST")
