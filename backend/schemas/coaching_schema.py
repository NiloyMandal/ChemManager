from marshmallow import Schema, fields, validate


# ----------------------------
# Create Coaching Session
# ----------------------------

class CoachingClassCreateSchema(Schema):
    class_name = fields.String(required=True)
    session_link = fields.Url(required=True)
    scheduled_datetime = fields.DateTime(required=True)


# ----------------------------
# Response Schema
# ----------------------------

class CoachingClassResponseSchema(Schema):
    id = fields.Integer()
    class_name = fields.String()
    session_link = fields.String()
    scheduled_datetime = fields.DateTime()
    created_at = fields.DateTime()
