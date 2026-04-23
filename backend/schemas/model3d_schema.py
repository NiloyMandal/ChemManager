from marshmallow import Schema, fields, validate


# -------- REQUEST SCHEMA --------

class UploadModelSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    molecule_name = fields.String(required=False, validate=validate.Length(max=120))
    model_type = fields.String(required=False, validate=validate.Length(max=50))
    file_url = fields.Url(required=False, load_default=None)
    description = fields.String(required=False, validate=validate.Length(max=2000))
    formula = fields.String(required=False, validate=validate.Length(max=120))
    atoms_data = fields.List(fields.Dict(), required=False, load_default=None)
    bonds_data = fields.List(fields.List(fields.Integer()), required=False, load_default=None)


class UpdateModelSchema(Schema):
    name = fields.String(validate=validate.Length(min=1, max=120))
    molecule_name = fields.String(validate=validate.Length(max=120))
    model_type = fields.String(validate=validate.Length(max=50))
    file_url = fields.Url(load_default=None)
    description = fields.String(validate=validate.Length(max=2000))
    formula = fields.String(validate=validate.Length(max=120))
    atoms_data = fields.List(fields.Dict(), load_default=None)
    bonds_data = fields.List(fields.List(fields.Integer()), load_default=None)


# -------- RESPONSE SCHEMAS --------

class ModelSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    molecule_name = fields.String()
    model_type = fields.String()
    file_url = fields.String()
    description = fields.String()
    formula = fields.String()
    atoms_data = fields.List(fields.Dict())
    bonds_data = fields.List(fields.List(fields.Integer()))


class ModelCollectionSchema(Schema):
    models = fields.List(fields.Nested(ModelSchema))
