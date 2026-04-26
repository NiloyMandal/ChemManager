from marshmallow import Schema, fields, validate
from .datetime_schema import DateTimeField

class PerformanceResponseSchema(Schema):

    student_id = fields.Int()

    # Add extra fields
    student_name = fields.Method("get_student_name")
    class_name = fields.Method("get_class_name")

    total_assignment_score = fields.Float(validate=validate.Range(min=0))
    total_assignment_max_score = fields.Float(validate=validate.Range(min=0))
    assignment_average = fields.Float(validate=validate.Range(min=0, max=100))

    total_experiment_score = fields.Float(validate=validate.Range(min=0))
    total_experiment_max_score = fields.Float(validate=validate.Range(min=0))
    experiment_average = fields.Float(validate=validate.Range(min=0, max=100))

    overall_average = fields.Float(validate=validate.Range(min=0, max=100))

    last_updated = DateTimeField()

    def get_student_name(self, obj):
        # obj = Performance instance
        return obj.student.name if obj.student else None

    def get_class_name(self, obj):
        if obj.student and obj.student.coaching_class:
            return obj.student.coaching_class.class_name
        return None


class PerformanceListSchema(Schema):
    performances = fields.List(fields.Nested(PerformanceResponseSchema))
