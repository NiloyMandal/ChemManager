from marshmallow import Schema, fields, validate


class DoubtCreateSchema(Schema):
    question_text = fields.String(required=True)


class DoubtReplySchema(Schema):
    tutor_reply = fields.String(required=True)


class DoubtResponseSchema(Schema):
    id = fields.Integer()
    question_text = fields.String()
    tutor_reply = fields.String(allow_none=True)
    status = fields.String()
    created_at = fields.DateTime()
    replied_at = fields.DateTime(allow_none=True)
