from marshmallow import Schema, fields, validate


# ----------- CREATE CHEMICAL -----------

class CreateChemicalSchema(Schema):
    slug = fields.String(required=True, validate=validate.Length(min=1, max=50))
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    chemical_type = fields.String(
        required=True,
        validate=validate.OneOf(["acid", "base", "metal", "salt", "indicator", "neutral"])
    )
    color = fields.String(load_default=None)
    hex_color = fields.String(load_default=None)
    formula = fields.String(required=True, validate=validate.Length(min=1, max=50))
    state = fields.String(
        load_default="liquid",
        validate=validate.OneOf(["liquid", "solid"])
    )
    ph_value = fields.Float(load_default=7.0)


class UpdateChemicalSchema(Schema):
    name = fields.String(validate=validate.Length(min=1, max=120))
    chemical_type = fields.String(
        validate=validate.OneOf(["acid", "base", "metal", "salt", "indicator", "neutral"])
    )
    color = fields.String(load_default=None)
    hex_color = fields.String(load_default=None)
    formula = fields.String(validate=validate.Length(min=1, max=50))
    state = fields.String(
        validate=validate.OneOf(["liquid", "solid"])
    )
    ph_value = fields.Float()


# ----------- CREATE REACTION -----------

class CreateReactionSchema(Schema):
    reactant_slugs = fields.List(
        fields.String(),
        required=True,
        validate=validate.Length(min=2)
    )
    equation = fields.String(load_default=None, validate=validate.Length(max=255))
    description = fields.String(required=True, validate=validate.Length(max=500))
    result_color = fields.String(load_default=None)
    result_hex = fields.String(load_default=None)
    bubbles = fields.Boolean(load_default=False)
    precipitate = fields.String(
        load_default=None,
        validate=validate.OneOf([None, "white", "brown", "blue", "green", "yellow"])
    )
    heat = fields.Integer(load_default=None)
    ph_change = fields.Float(load_default=None)
    consumes_solids = fields.Boolean(load_default=False)
    safety_warning = fields.String(load_default=None, validate=validate.Length(max=500))


class UpdateReactionSchema(Schema):
    equation = fields.String(load_default=None, validate=validate.Length(max=255))
    description = fields.String(validate=validate.Length(max=500))
    result_color = fields.String(load_default=None)
    result_hex = fields.String(load_default=None)
    bubbles = fields.Boolean()
    precipitate = fields.String(
        load_default=None,
        validate=validate.OneOf([None, "white", "brown", "blue", "green", "yellow"])
    )
    heat = fields.Integer(load_default=None)
    ph_change = fields.Float(load_default=None)
    consumes_solids = fields.Boolean()
    safety_warning = fields.String(load_default=None, validate=validate.Length(max=500))


# ----------- CREATE EXPERIMENT -----------

class CreateExperimentSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(max=200))
    description = fields.String(required=True, validate=validate.Length(max=2000))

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

