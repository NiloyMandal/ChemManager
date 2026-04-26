from marshmallow import Schema, fields, validate
from .datetime_schema import DateTimeField


class AnnouncementCreateSchema(Schema):
    title = fields.String(
        required=True, validate=validate.Length(min=1, max=255)
    )
    body = fields.String(load_default="")
    batch_id = fields.Integer(load_default=None, allow_none=True)


class AnnouncementResponseSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    body = fields.String()
    batch_id = fields.Integer(allow_none=True)
    batch_name = fields.String(allow_none=True)
    created_by = fields.Integer()
    author_name = fields.String()
    created_at = DateTimeField()
