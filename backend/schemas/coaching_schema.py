from marshmallow import Schema, fields, validate


# ----------------------------
# Create Coaching Session
# ----------------------------

class CoachingClassCreateSchema(Schema):
    class_name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    session_link = fields.Url(load_default=None)
    scheduled_datetime = fields.DateTime(load_default=None)


# ----------------------------
# Response Schema
# ----------------------------

class CoachingClassResponseSchema(Schema):
    id = fields.Integer()
    class_name = fields.String()
    session_link = fields.String()
    scheduled_datetime = fields.DateTime()
    created_at = fields.DateTime()
