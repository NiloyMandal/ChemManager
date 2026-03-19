from marshmallow import Schema, fields


class ProfileResponseSchema(Schema):
    id = fields.Int()
    name = fields.String()
    email = fields.String()
    role = fields.Method("get_role_name")
    bio = fields.String()
    profile_picture_url = fields.String()
    phone = fields.String()
    roll_number = fields.String()
    class_id = fields.Int()
    class_name = fields.Method("get_class_name")

    def get_class_name(self, obj):
        return obj.coaching_class.class_name if obj.coaching_class else None

    def get_role_name(self, obj):
        return obj.role.name if obj.role else None


class ProfileUpdateSchema(Schema):
    name = fields.String(required=False)
    bio = fields.String(required=False)
