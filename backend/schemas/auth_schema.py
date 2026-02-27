from marshmallow import Schema, fields, validate


# -------- REQUEST SCHEMAS --------

class LoginSchema(Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True)


class RegisterSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=2))
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=6))
    role = fields.String(required=True)


# -------- RESPONSE SCHEMA --------

class AuthResponseSchema(Schema):
    token = fields.String()
    email = fields.Email()
    role = fields.String()
    id = fields.Integer()
    name = fields.String()
