from marshmallow import Schema, fields, validate


# ----------- CREATE EXPERIMENT -----------

class CreateExperimentSchema(Schema):
    title = fields.String(required=True)
    description = fields.String(required=True)

    difficulty_level = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=5)
    )

    simulation_config = fields.Dict(required=True)


# ----------- START EXPERIMENT -----------

class StartExperimentSchema(Schema):
    mode = fields.String(
        required=True,
        validate=validate.OneOf(["demo", "practice", "exam"])
    )


# ----------- MIX CHEMICALS -----------

class MixChemicalsSchema(Schema):
    chemical_ids = fields.List(
        fields.Integer(),
        required=True,
        validate=validate.Length(min=1)
    )


# ----------- EXPERIMENT LIST RESPONSE -----------

class ExperimentListSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    description = fields.String()
    difficulty_level = fields.Integer()


class ExperimentCollectionSchema(Schema):
    experiments = fields.List(fields.Nested(ExperimentListSchema))


# ----------- SUBMIT RESPONSE SCHEMA -----------

class ExperimentSubmitResponseSchema(Schema):
    final_score = fields.Float(allow_none=True)


# ----------- ATTEMPT RESPONSE (Optional but Clean) -----------

class ExperimentAttemptResponseSchema(Schema):
    attempt_id = fields.Integer()

