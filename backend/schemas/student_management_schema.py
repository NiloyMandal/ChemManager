from marshmallow import Schema, fields, validate


class StudentUpdateSchema(Schema):
    """Schema for updating student details."""
    class_id = fields.Integer(required=False, allow_none=True)
    roll_number = fields.String(required=False, allow_none=True, validate=validate.Length(max=50))
    phone = fields.String(required=False, validate=validate.Length(min=7, max=20))
    name = fields.String(required=False, validate=validate.Length(min=2, max=120))
    parent_id = fields.Integer(required=False, allow_none=True)
