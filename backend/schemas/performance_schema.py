from marshmallow import Schema, fields


class PerformanceResponseSchema(Schema):

    student_id = fields.Int()

    total_assignment_score = fields.Float()
    total_assignment_max_score = fields.Float()
    assignment_average = fields.Float()

    total_experiment_score = fields.Float()
    total_experiment_max_score = fields.Float()
    experiment_average = fields.Float()

    overall_average = fields.Float()

    last_updated = fields.DateTime()
