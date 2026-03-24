from marshmallow import Schema, fields, validate


VALID_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class WeeklyScheduleCreateSchema(Schema):
    day = fields.String(required=True, validate=validate.OneOf(VALID_DAYS))
    time_start = fields.String(required=True, validate=validate.Regexp(
        r"^\d{1,2}:\d{2}$", error="Must be in HH:MM format"
    ))
    time_end = fields.String(load_default=None, allow_none=True, validate=validate.Regexp(
        r"^\d{1,2}:\d{2}$", error="Must be in HH:MM format"
    ))
    subject = fields.String(required=True)
    batch = fields.String(load_default=None, allow_none=True)
    teacher = fields.String(load_default=None, allow_none=True)
    room = fields.String(load_default=None, allow_none=True)
    meeting_link = fields.String(load_default=None, allow_none=True)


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
    created_at = fields.DateTime()
