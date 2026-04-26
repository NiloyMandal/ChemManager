from marshmallow import Schema, fields, validate, validates_schema, ValidationError
from .datetime_schema import DateTimeField


VALID_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class WeeklyScheduleCreateSchema(Schema):
    day = fields.String(required=True, validate=validate.OneOf(VALID_DAYS))
    time_start = fields.String(required=True, validate=validate.Regexp(
        r"^\d{1,2}:\d{2}$", error="Must be in HH:MM format"
    ))
    time_end = fields.String(load_default=None, allow_none=True, validate=validate.Regexp(
        r"^\d{1,2}:\d{2}$", error="Must be in HH:MM format"
    ))
    subject = fields.String(required=True, validate=validate.Length(min=1, max=120))
    batch = fields.String(load_default=None, allow_none=True)
    teacher = fields.String(load_default=None, allow_none=True)
    room = fields.String(load_default=None, allow_none=True)
    meeting_link = fields.String(load_default=None, allow_none=True)

    @validates_schema
    def validate_times(self, data, **kwargs):
        time_start = data.get("time_start")
        time_end = data.get("time_end")
        if time_start and time_end and time_end <= time_start:
            raise ValidationError("time_end must be after time_start")


class WeeklyScheduleResponseSchema(Schema):
    id = fields.Integer()
    day = fields.String()
    time_start = fields.String()
    time_end = fields.String()
    subject = fields.String()
    batch = fields.String()
    teacher = fields.String()
    room = fields.String()
    meeting_link = fields.String()
    created_at = DateTimeField()
