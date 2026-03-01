from marshmallow import Schema, fields

class PerformanceResponseSchema(Schema):

    student_id = fields.Int()

    # Add extra fields
    student_name = fields.Method("get_student_name")
    class_name = fields.Method("get_class_name")

    total_assignment_score = fields.Float()
    total_assignment_max_score = fields.Float()
    assignment_average = fields.Float()

    total_experiment_score = fields.Float()
    total_experiment_max_score = fields.Float()
    experiment_average = fields.Float()

    overall_average = fields.Float()

    last_updated = fields.DateTime()

    def get_student_name(self, obj):
        # obj = Performance instance
        return obj.student.name if obj.student else None

    def get_class_name(self, obj):
        # Only works if you have class relationship defined in User
        # Example: student.class_.name
        try:
            return obj.student.class_.name
        except:
            return None


class PerformanceListSchema(Schema):
    performances = fields.List(fields.Nested(PerformanceResponseSchema))
