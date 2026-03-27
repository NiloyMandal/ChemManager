from marshmallow import Schema, fields, validate


class DoubtCreateSchema(Schema):
    question_text = fields.String(required=True, validate=validate.Length(min=1, max=2000))


class DoubtReplySchema(Schema):
    tutor_reply = fields.String(required=True, validate=validate.Length(min=1, max=2000))


class DoubtResponseSchema(Schema):
    id = fields.Integer()
    question_text = fields.String()
    tutor_reply = fields.String(allow_none=True)
    status = fields.String(validate=validate.OneOf(["pending", "resolved"]))
    student_id = fields.Integer()
    tutor_id = fields.Integer(allow_none=True)
    created_at = fields.DateTime()
    replied_at = fields.DateTime(allow_none=True)
