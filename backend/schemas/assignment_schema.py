from marshmallow import Schema, fields, validate
from .datetime_schema import DateTimeField


# --------------------
# Assignment Schemas
# --------------------

class AssignmentCreateSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(min=1, max=120))

    level = fields.Integer(
        required=True,
        validate=validate.Range(min=1, max=5)
    )

    deadline = DateTimeField(required=False, allow_none=True, metadata={"description": "Assignment deadline (assumed IST if no timezone)"})

    allow_multiple_attempts = fields.Boolean(required=False)
    class_id = fields.Integer(required=False, allow_none=True)


class AssignmentResponseSchema(Schema):
    id = fields.Integer()
    title = fields.String()
    level = fields.Integer()
    deadline = DateTimeField(allow_none=True)
    allow_multiple_attempts = fields.Boolean()
    class_id = fields.Integer()
    class_name = fields.String()
    created_by = fields.Integer()
    created_at = DateTimeField()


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

# --------------------
# Update Schemas
# --------------------

class AssignmentUpdateSchema(Schema):
    title = fields.String(validate=validate.Length(min=1, max=120))
    level = fields.Integer(validate=validate.Range(min=1, max=5))
    deadline = DateTimeField(allow_none=True, metadata={"description": "Assignment deadline (assumed IST if no timezone)"})
    allow_multiple_attempts = fields.Boolean()
    class_id = fields.Integer(allow_none=True)


class QuestionUpdateSchema(Schema):
    text = fields.String(validate=validate.Length(min=1, max=1000))
    marks = fields.Float(validate=validate.Range(min=0))
    negative_marks = fields.Float(validate=validate.Range(min=0))


class OptionUpdateSchema(Schema):
    option_text = fields.String(validate=validate.Length(min=1, max=255))
    is_correct = fields.Boolean()


# --------------------
# AI Assignment Schemas
# --------------------

class AIGenerateAssignmentSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    topic = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    description = fields.String(required=False, validate=validate.Length(max=2000))
    reference_links = fields.List(
        fields.String(validate=validate.Length(max=2000)),
        required=False,
        validate=validate.Length(max=20),
    )
    difficulty = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    num_questions = fields.Integer(required=True, validate=validate.Range(min=1, max=50))


class AIOptionSchema(Schema):
    option_text = fields.String(required=True, validate=validate.Length(min=1, max=255))
    is_correct = fields.Boolean(required=True)


class AIQuestionSchema(Schema):
    text = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    marks = fields.Float(required=False, validate=validate.Range(min=0, max=100))
    negative_marks = fields.Float(required=False, validate=validate.Range(min=0, max=100))
    options = fields.List(
        fields.Nested(AIOptionSchema),
        required=True,
        validate=validate.Length(min=1, max=6),
    )


class AIPublishAssignmentSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    level = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    deadline = fields.DateTime(required=False, allow_none=True)
    class_id = fields.Integer(required=False, allow_none=True)
    questions = fields.List(
        fields.Nested(AIQuestionSchema),
        required=True,
        validate=validate.Length(min=1, max=50),
    )


# --------------------
# Question Bank Schema
# --------------------

class ImportQuestionsSchema(Schema):
    question_ids = fields.List(
        fields.Integer(strict=True),
        required=True,
        validate=validate.Length(min=1, max=100),
    )
