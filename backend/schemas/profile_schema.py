from marshmallow import Schema, fields


class ProfileResponseSchema(Schema):
    id = fields.Int()
    name = fields.String()
    email = fields.String()
    role = fields.Method("get_role_name")

    def get_role_name(self, obj):
        return obj.role.name if obj.role else None


class ProfileUpdateSchema(Schema):
    name = fields.String(required=False)
