from marshmallow import Schema, fields, validate


# --------------------
# Assignment Schemas
# --------------------

class AssignmentCreateSchema(Schema):
    title = fields.String(required=True)
    level = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=5)
    )
    deadline = fields.DateTime(required=False)


class AssignmentResponseSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    level = fields.Integer()
    deadline = fields.DateTime()
    created_at = fields.DateTime()


# --------------------
# Question Schemas
# --------------------

class QuestionCreateSchema(Schema):
    text = fields.String(required=True)


class OptionCreateSchema(Schema):
    option_text = fields.String(required=True)
    is_correct = fields.Boolean(required=True)


# --------------------
# Attempt Schema
# --------------------

class AttemptSchema(Schema):
    question_id = fields.Integer(required=True)
    selected_option_id = fields.Integer(required=True)
