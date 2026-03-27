from marshmallow import Schema, fields, validate, pre_load


# -------- REQUEST SCHEMAS --------

class LoginSchema(Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True)


class RegisterSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=2, max=120))
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=6, max=128))
    role = fields.String(required=True, validate=validate.OneOf(["student", "parent"]))
    phone = fields.String(required=True, validate=validate.Length(min=7, max=20))

    @pre_load
    def normalize_role(self, data, **kwargs):
        if "role" in data and isinstance(data["role"], str):
            data["role"] = data["role"].lower()
        return data


# -------- RESPONSE SCHEMA --------

class AuthResponseSchema(Schema):
    token = fields.String()
    email = fields.Email()
    role = fields.String()
    id = fields.Integer()
    name = fields.String()
