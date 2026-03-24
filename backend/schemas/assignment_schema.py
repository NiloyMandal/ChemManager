from marshmallow import Schema, fields, validate


# --------------------
# Assignment Schemas
# --------------------

class AssignmentCreateSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(min=1, max=120))

    level = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=5)
    )

    deadline = fields.DateTime(required=False)

    allow_multiple_attempts = fields.Boolean(required=False)
    class_id = fields.Integer(required=False, allow_none=True)


class AssignmentResponseSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    level = fields.Integer()
    deadline = fields.DateTime()
    allow_multiple_attempts = fields.Boolean()
    class_id = fields.Integer()
    class_name = fields.String()
    created_by = fields.Integer()
    created_at = fields.DateTime()


# --------------------
# Question Schemas
# --------------------

class QuestionCreateSchema(Schema):
    text = fields.String(required=True, validate=validate.Length(min=1, max=1000))

    marks = fields.Float(
        required=False,
        validate=validate.Range(min=0)
    )

    negative_marks = fields.Float(
        required=False,
        validate=validate.Range(min=0)
    )


class OptionCreateSchema(Schema):
    option_text = fields.String(required=True, validate=validate.Length(min=1, max=255))
    is_correct = fields.Boolean(required=True)


# --------------------
# Attempt Schema
# --------------------

class AttemptSchema(Schema):
    question_id = fields.Integer(required=True)
    selected_option_id = fields.Integer(required=True)


# --------------------
# AI Assignment Schemas
# --------------------

class AIGenerateAssignmentSchema(Schema):
    title = fields.String(required=True)
    topic = fields.String(required=True)
    description = fields.String(required=False)
    reference_links = fields.List(fields.String(), required=False)
    difficulty = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    num_questions = fields.Integer(required=True, validate=validate.Range(min=1))


class AIOptionSchema(Schema):
    option_text = fields.String(required=True)
    is_correct = fields.Boolean(required=True)


class AIQuestionSchema(Schema):
    text = fields.String(required=True)
    marks = fields.Float(required=False)
    negative_marks = fields.Float(required=False)
    options = fields.List(fields.Nested(AIOptionSchema), required=True)


class AIPublishAssignmentSchema(Schema):
    title = fields.String(required=True)
    level = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    deadline = fields.DateTime(required=False)
    class_id = fields.Integer(required=False, allow_none=True)
    questions = fields.List(fields.Nested(AIQuestionSchema), required=True)
