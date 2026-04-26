from marshmallow import Schema, fields, validate
from .datetime_schema import DateTimeField


# ----------------------------
# Create Coaching Session
# ----------------------------

class CoachingClassCreateSchema(Schema):
    class_name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    session_link = fields.Url(load_default=None)
    scheduled_datetime = DateTimeField(load_default=None, metadata={"description": "Session time (assumed IST if no timezone)"})


# ----------------------------
# Response Schema
# ----------------------------

class CoachingClassResponseSchema(Schema):
    id = fields.Integer()
    class_name = fields.String()
    session_link = fields.String()
    scheduled_datetime = DateTimeField()
    created_at = DateTimeField()
