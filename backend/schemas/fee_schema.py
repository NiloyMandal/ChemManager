from marshmallow import Schema, fields, validate


# -------- REQUEST SCHEMAS --------

class CreateFeeSchema(Schema):
    student_id = fields.Integer(required=True)
    total_amount = fields.Float(
        required=True,
        validate=validate.Range(min=0.01)
    )
    due_date = fields.DateTime(required=False)


class RecordPaymentSchema(Schema):
    amount = fields.Float(
        required=True,
        validate=validate.Range(min=0.01)
    )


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
    remaining_amount = fields.Float()
    status = fields.String(validate=validate.OneOf(["paid", "partial", "unpaid"]))
    due_date = fields.DateTime()
    is_overdue = fields.Boolean()
    created_at = fields.DateTime()
    last_payment_date = fields.DateTime()


class FeeDetailSchema(FeeSummarySchema):
    payments = fields.List(fields.Nested(PaymentSchema))


class FinancialSummarySchema(Schema):
    total_assigned = fields.Float()
    total_collected = fields.Float()
    total_outstanding = fields.Float()
    paid_records = fields.Integer()
    partial_records = fields.Integer()
    unpaid_records = fields.Integer()

