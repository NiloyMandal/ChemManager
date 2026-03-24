from marshmallow import Schema, fields, validate

_VALID_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class AssignmentInputSchema(Schema):
    title = fields.String(required=True)
    deadline = fields.Date(required=True)


class WeeklyPlanRequestSchema(Schema):
    week_start = fields.Date(required=False)
    preferences = fields.String(required=False, allow_none=True, validate=validate.Length(max=2000))

    # Student-entered context for better planning quality
    performance_summary = fields.String(required=False, allow_none=True, validate=validate.Length(max=2000))
    issues = fields.String(required=False, allow_none=True, validate=validate.Length(max=2000))
    subject_priorities = fields.Dict(
        keys=fields.String(),
        values=fields.Integer(),
        required=False,
    )
    daily_available_hours = fields.Dict(
        keys=fields.String(validate=validate.OneOf(_VALID_DAYS)),
        values=fields.Float(validate=validate.Range(min=0.0, max=24.0)),
        required=False,
    )

    # Optional extra assignments from UI
    assignments = fields.List(
        fields.Nested(AssignmentInputSchema),
        required=False,
        load_default=list,
    )


class WeeklyPlanResponseSchema(Schema):
    task_id = fields.Integer()
    student_id = fields.Integer()
    week_start = fields.Date()
    week_end = fields.Date()
    weekly_plan = fields.Dict(keys=fields.String(), values=fields.List(fields.String()))
    raw_text = fields.String(allow_none=True)
