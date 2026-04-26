from decimal import Decimal
from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func

from extensions import db
from utils.datetime_utils import ensure_utc
from models import Fee, Payment, User
from models.user import Role
from schemas.fee_schema import (
    CreateFeeSchema,
    RecordPaymentSchema,
    FeeSummarySchema,
)

fees_ns = Namespace("fees", description="Fee Management APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

create_fee_model = fees_ns.model("CreateFee", {
    "student_id": fields.Integer(required=True),
    "total_amount": fields.Float(required=True),
    "due_date": fields.DateTime
})

record_payment_model = fees_ns.model("RecordPayment", {
    "amount": fields.Float(required=True)
})

fee_summary_model = fees_ns.model("FeeSummary", {
    "fee_id": fields.Integer,
    "student_id": fields.Integer,
    "student_name": fields.String,
    "total_amount": fields.Float,
    "paid_amount": fields.Float(attribute="paid_amount_calculated"),
    "remaining_amount": fields.Float,
    "status": fields.String,
    "due_date": fields.DateTime,
    "is_overdue": fields.Boolean,
    "created_at": fields.DateTime,
    "last_payment_date": fields.DateTime
})

payment_model = fees_ns.model("Payment", {
    "payment_id": fields.Integer,
    "amount": fields.Float,
    "paid_at": fields.DateTime,
    "recorded_by": fields.Integer
})

fee_detail_model = fees_ns.inherit("FeeDetail", fee_summary_model, {
    "payments": fields.List(fields.Nested(payment_model))
})

financial_summary_model = fees_ns.model("FinancialSummary", {
    "total_assigned": fields.Float,
    "total_collected": fields.Float,
    "total_outstanding": fields.Float,
    "paid_records": fields.Integer,
    "partial_records": fields.Integer,
    "unpaid_records": fields.Integer
})

fee_list_model = fees_ns.model("FeeListResponse", {
    "fees": fields.List(fields.Nested(fee_summary_model))
})

message_response_model = fees_ns.model("MessageResponse", {
    "message": fields.String
})

create_fee_response_model = fees_ns.model("CreateFeeResponse", {
    "message": fields.String,
    "fee_id": fields.Integer
})

record_payment_response_model = fees_ns.model("RecordPaymentResponse", {
    "message": fields.String,
    "total_paid": fields.Float,
    "remaining_amount": fields.Float,
    "status": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_fee_schema = CreateFeeSchema()
payment_schema = RecordPaymentSchema()
fee_summary_schema = FeeSummarySchema()


# =====================================================
# LIST STUDENTS (for fee creation dropdown)
# =====================================================

student_item_model = fees_ns.model("StudentItem", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String
})

@fees_ns.route("/students")
class ListStudentsAPI(Resource):

    @fees_ns.marshal_list_with(student_item_model)
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "teacher":
            fees_ns.abort(403, "Unauthorized")

        student_role = Role.query.filter_by(name="student").first()
        if not student_role:
            return [], 200

        students = User.query.filter_by(role_id=student_role.id).all()
        return [{"id": s.id, "name": s.name, "email": s.email} for s in students], 200


# =====================================================
# CREATE FEE RECORD
# =====================================================

@fees_ns.route("")
class CreateFeeAPI(Resource):

    @fees_ns.expect(create_fee_model)
    @fees_ns.marshal_with(create_fee_response_model, code=201)
    @fees_ns.response(403, "Unauthorized")
    @fees_ns.response(404, "Student not found")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            fees_ns.abort(403, "Unauthorized")

        data = create_fee_schema.load(request.get_json())

        student = db.session.get(User, data["student_id"])
        if not student:
            fees_ns.abort(404, "Student not found")

        fee = Fee(
            student_id=data["student_id"],
            total_amount=data["total_amount"],
            paid_amount=0,
            due_date=ensure_utc(data.get("due_date")),
            status="unpaid"
        )

        db.session.add(fee)
        db.session.commit()

        return {"message": "Fee record created", "fee_id": fee.id}, 201


# =====================================================
# RECORD PAYMENT
# =====================================================

@fees_ns.route("/<int:fee_id>/pay")
class RecordPaymentAPI(Resource):

    @fees_ns.expect(record_payment_model)
    @fees_ns.marshal_with(record_payment_response_model, code=201)
    @fees_ns.response(403, "Unauthorized")
    @fees_ns.response(404, "Fee not found")
    @fees_ns.response(400, "Payment exceeds total fee")
    @jwt_required()
    def post(self, fee_id):

        role = get_jwt().get("role")
        user_id = int(get_jwt_identity())

        fee = db.session.get(Fee, fee_id)
        if not fee:
            fees_ns.abort(404, "Fee not found")

        if role == "student" and fee.student_id != user_id:
            fees_ns.abort(403, "Unauthorized")
        elif role not in ("teacher", "student"):
            fees_ns.abort(403, "Unauthorized")

        data = payment_schema.load(request.get_json())

        current_paid = sum((p.amount for p in fee.payments), Decimal("0.00"))
        if current_paid + data["amount"] > fee.total_amount:
            fees_ns.abort(400, "Payment exceeds total fee")

        try:
            payment = Payment(
                amount=data["amount"],
                recorded_by=user_id,
                fee_id=fee.id
            )

            db.session.add(payment)
            db.session.flush()

            db.session.expire(fee, ["payments"])
            actual_paid = sum((p.amount for p in fee.payments), Decimal("0.00"))
            fee.paid_amount = actual_paid

            if actual_paid >= fee.total_amount:
                fee.status = "paid"
            elif actual_paid == Decimal("0.00"):
                fee.status = "unpaid"
            else:
                fee.status = "partial"

            db.session.commit()

        except Exception:
            db.session.rollback()
            fees_ns.abort(500, "Payment failed")

        return {
            "message": "Payment recorded",
            "total_paid": fee.paid_amount_calculated,
            "remaining_amount": fee.remaining_amount,
            "status": fee.status
        }, 201


# =====================================================
# GET ALL FEES (Tutor)
# =====================================================

@fees_ns.route("/all")
class GetAllFeesAPI(Resource):

    @fees_ns.marshal_list_with(fee_summary_model)
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "teacher":
            fees_ns.abort(403, "Unauthorized")

        status_filter = request.args.get("status")

        query = Fee.query
        if status_filter:
            query = query.filter_by(status=status_filter)

        fees = query.all()

        return fees, 200


# =====================================================
# GET SINGLE FEE
# =====================================================

@fees_ns.route("/<int:fee_id>")
class FeeDetailAPI(Resource):

    @fees_ns.marshal_with(fee_detail_model)
    @fees_ns.response(404, "Fee not found")
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self, fee_id):

        role = get_jwt().get("role")
        user_id = int(get_jwt_identity())

        fee = db.session.get(Fee, fee_id)
        if not fee:
            fees_ns.abort(404, "Fee not found")

        if role == "student" and fee.student_id != user_id:
            fees_ns.abort(403, "Unauthorized")

        if role == "parent":
            children_ids = [c.id for c in User.query.filter_by(parent_id=user_id).all()]
            if fee.student_id not in children_ids:
                fees_ns.abort(403, "Unauthorized")

        return fee, 200


# =====================================================
# STUDENT VIEW OWN FEES
# =====================================================

@fees_ns.route("/my")
class MyFeesAPI(Resource):

    @fees_ns.marshal_list_with(fee_summary_model)
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self):

        role = get_jwt().get("role")
        user_id = int(get_jwt_identity())

        if role == "student":
            fees = Fee.query.filter_by(student_id=user_id).all()
            return fees, 200

        if role == "parent":
            children_ids = [c.id for c in User.query.filter_by(parent_id=user_id).all()]
            if not children_ids:
                return [], 200
            fees = Fee.query.filter(Fee.student_id.in_(children_ids)).all()
            return fees, 200

        fees_ns.abort(403, "Unauthorized")


# =====================================================
# FINANCIAL SUMMARY
# =====================================================

@fees_ns.route("/summary")
class FinancialSummaryAPI(Resource):

    @fees_ns.marshal_with(financial_summary_model)
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "teacher":
            fees_ns.abort(403, "Unauthorized")

        total_assigned = db.session.query(
            func.coalesce(func.sum(Fee.total_amount), 0)
        ).scalar()

        total_collected = db.session.query(
            func.coalesce(func.sum(Payment.amount), 0)
        ).scalar()

        total_outstanding = total_assigned - total_collected

        return {
            "total_assigned": float(total_assigned),
            "total_collected": float(total_collected),
            "total_outstanding": float(total_outstanding),
            "paid_records": Fee.query.filter_by(status="paid").count(),
            "partial_records": Fee.query.filter_by(status="partial").count(),
            "unpaid_records": Fee.query.filter_by(status="unpaid").count()
        }, 200

