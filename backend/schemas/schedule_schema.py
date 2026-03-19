from marshmallow import Schema, fields


class WeeklyScheduleCreateSchema(Schema):
    day = fields.String(required=True)
    time_start = fields.String(required=True)
    time_end = fields.String(load_default=None)
    subject = fields.String(required=True)
    batch = fields.String(load_default=None)
    teacher = fields.String(load_default=None)
    room = fields.String(load_default=None)
    meeting_link = fields.String(load_default=None)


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
