from marshmallow import Schema, fields, validate


# -------- REQUEST SCHEMAS --------

class CreateFeeSchema(Schema):
    student_id = fields.Integer(required=True)
    total_amount = fields.Float(required=True, validate=validate.Range(min=0.01))
    due_date = fields.DateTime(required=False)


class RecordPaymentSchema(Schema):
    amount = fields.Float(required=True, validate=validate.Range(min=0.01))


# -------- RESPONSE SCHEMAS --------

class PaymentSchema(Schema):
    payment_id = fields.Integer(attribute="id")
    amount = fields.Float()
    paid_at = fields.DateTime()
    recorded_by = fields.Integer()


class FeeSummarySchema(Schema):
    fee_id = fields.Integer(attribute="id")
    student_id = fields.Integer()
    student_name = fields.String(attribute="student.name")
    total_amount = fields.Float()
    paid_amount = fields.Float()
    status = fields.String()
    due_date = fields.DateTime()
    created_at = fields.DateTime()


class FeeDetailSchema(FeeSummarySchema):
    payments = fields.List(fields.Nested(PaymentSchema))
