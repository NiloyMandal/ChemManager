from marshmallow import Schema, fields, validate
from decimal import Decimal


# -------- REQUEST SCHEMAS --------

class CreateFeeSchema(Schema):
    student_id = fields.Integer(required=True)
    total_amount = fields.Decimal(
        required=True,
        as_string=False,
        validate=validate.Range(min=Decimal('0.01'))
    )
    due_date = fields.DateTime(required=False)


class RecordPaymentSchema(Schema):
    amount = fields.Decimal(
        required=True,
        as_string=False,
        validate=validate.Range(min=Decimal('0.01'))
    )


# -------- RESPONSE SCHEMAS --------

class PaymentSchema(Schema):
    payment_id = fields.Integer(attribute="id")
    amount = fields.Decimal(as_string=False)
    paid_at = fields.DateTime()
    recorded_by = fields.Integer()


class FeeSummarySchema(Schema):
    fee_id = fields.Integer(attribute="id")
    student_id = fields.Integer()
    student_name = fields.String(attribute="student.name")
    total_amount = fields.Decimal(as_string=False)
    paid_amount = fields.Decimal(as_string=False, attribute="paid_amount_calculated")
    remaining_amount = fields.Decimal(as_string=False)
    status = fields.String(validate=validate.OneOf(["paid", "partial", "unpaid"]))
    due_date = fields.DateTime()
    is_overdue = fields.Boolean()
    created_at = fields.DateTime()
    last_payment_date = fields.DateTime()


class FeeDetailSchema(FeeSummarySchema):
    payments = fields.List(fields.Nested(PaymentSchema))


class FinancialSummarySchema(Schema):
    total_assigned = fields.Decimal(as_string=False)
    total_collected = fields.Decimal(as_string=False)
    total_outstanding = fields.Decimal(as_string=False)
    paid_records = fields.Integer()
    partial_records = fields.Integer()
    unpaid_records = fields.Integer()

