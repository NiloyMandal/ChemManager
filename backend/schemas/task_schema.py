from marshmallow import Schema, ValidationError, fields, validate, validates, validates_schema

_VALID_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

_MAX_TEXT_LEN = 1000
_MAX_SUBJECTS = 10
_MAX_SUBJECT_NAME_LEN = 50
_MAX_WEEKLY_HOURS = 80


class AssignmentInputSchema(Schema):
    title = fields.String(required=True)
    deadline = fields.Date(required=True)


class WeeklyPlanRequestSchema(Schema):
    week_start = fields.Date(required=False)
    preferences = fields.String(
        required=False,
        allow_none=True,
        validate=validate.Length(max=_MAX_TEXT_LEN, error=f"Preferences must be at most {_MAX_TEXT_LEN} characters."),
    )
    performance_summary = fields.String(
        required=False,
        allow_none=True,
        validate=validate.Length(
            max=_MAX_TEXT_LEN, error=f"Performance summary must be at most {_MAX_TEXT_LEN} characters."
        ),
    )
    issues = fields.String(
        required=False,
        allow_none=True,
        validate=validate.Length(max=_MAX_TEXT_LEN, error=f"Issues must be at most {_MAX_TEXT_LEN} characters."),
    )
    subject_priorities = fields.Dict(
        keys=fields.String(
            validate=validate.Length(max=_MAX_SUBJECT_NAME_LEN, error=f"Subject name must be at most {_MAX_SUBJECT_NAME_LEN} characters.")
        ),
        values=fields.Integer(validate=validate.Range(min=1, max=5, error="Priority must be between 1 and 5.")),
        required=False,
    )
    daily_available_hours = fields.Dict(
        keys=fields.String(validate=validate.OneOf(_VALID_DAYS)),
        values=fields.Float(validate=validate.Range(min=0.0, max=24.0, error="Hours per day must be between 0 and 24.")),
        required=False,
    )
    assignments = fields.List(
        fields.Nested(AssignmentInputSchema),
        required=False,
        load_default=list,
    )

    @validates("subject_priorities")
    def validate_subject_count(self, value, **kwargs):
        if value and len(value) > _MAX_SUBJECTS:
            raise ValidationError(f"At most {_MAX_SUBJECTS} subjects are allowed.")

    @validates_schema
    def validate_total_hours(self, data, **kwargs):
        hours = data.get("daily_available_hours") or {}
        total = sum(hours.values())
        if total > _MAX_WEEKLY_HOURS:
            raise ValidationError(
                {"daily_available_hours": [f"Total weekly study hours cannot exceed {_MAX_WEEKLY_HOURS}."]}
            )


class WeeklyPlanResponseSchema(Schema):
    task_id = fields.Integer()
    student_id = fields.Integer()
    week_start = fields.Date()
    week_end = fields.Date()
    weekly_plan = fields.Dict(keys=fields.String(), values=fields.List(fields.String()))
    raw_text = fields.String(allow_none=True)
