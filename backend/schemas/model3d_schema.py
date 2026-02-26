from marshmallow import Schema, fields, validate


# -------- REQUEST SCHEMA --------

class UploadModelSchema(Schema):
    name = fields.String(required=True)
    molecule_name = fields.String(required=False)
    model_type = fields.String(required=False)
    file_url = fields.Url(required=True)
    description = fields.String(required=False)


# -------- RESPONSE SCHEMAS --------

class ModelSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    molecule_name = fields.String()
    model_type = fields.String()
    file_url = fields.String()
    description = fields.String()


class ModelCollectionSchema(Schema):
    models = fields.List(fields.Nested(ModelSchema))
