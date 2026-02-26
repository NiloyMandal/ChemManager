from marshmallow import Schema, fields, validate


# ----------- CREATE EXPERIMENT -----------

class CreateExperimentSchema(Schema):
    title = fields.String(required=True)
    description = fields.String(required=True)
    difficulty_level = fields.Integer(required=True)
    simulation_config = fields.Dict(required=True)


# ----------- START EXPERIMENT -----------

class StartExperimentSchema(Schema):
    mode = fields.String(
        required=True,
        validate=validate.OneOf(["demo", "practice", "exam"])
    )


# ----------- MIX CHEMICALS -----------

class MixChemicalsSchema(Schema):
    chemical_ids = fields.List(fields.Integer(), required=True)


# ----------- RESPONSE SCHEMAS -----------

class ExperimentListSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    description = fields.String()
    difficulty_level = fields.Integer()


class ExperimentCollectionSchema(Schema):
    experiments = fields.List(fields.Nested(ExperimentListSchema))
