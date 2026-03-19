from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func

from extensions import db
from models import Fee, Payment, User
from schemas.fee_schema import (
    CreateFeeSchema,
    RecordPaymentSchema,
    FeeSummarySchema,
    FeeDetailSchema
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
    "paid_amount": fields.Float,
    "remaining_amount": fields.Float,
    "status": fields.String,
    "due_date": fields.DateTime,
    "is_overdue": fields.Boolean,
    "created_at": fields.DateTime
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
fee_detail_schema = FeeDetailSchema()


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
            return {"message": "Unauthorized"}, 403

        from models.user import Role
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
            return {"message": "Unauthorized"}, 403

        data = create_fee_schema.load(request.get_json())

        student = User.query.get(data["student_id"])
        if not student:
            return {"message": "Student not found"}, 404

        fee = Fee(
            student_id=data["student_id"],
            total_amount=data["total_amount"],
            paid_amount=0,
            due_date=data.get("due_date"),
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

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        fee = Fee.query.get(fee_id)
        if not fee:
            return {"message": "Fee not found"}, 404

        data = payment_schema.load(request.get_json())
        teacher_id = int(get_jwt_identity())

        if fee.paid_amount + data["amount"] > fee.total_amount:
            return {"message": "Payment exceeds total fee"}, 400

        try:
            payment = Payment(
                amount=data["amount"],
                recorded_by=teacher_id,
                fee_id=fee.id
            )

            db.session.add(payment)

            fee.paid_amount += data["amount"]

            if fee.paid_amount == fee.total_amount:
                fee.status = "paid"
            elif fee.paid_amount > 0:
                fee.status = "partial"
            else:
                fee.status = "unpaid"

            db.session.commit()

        except Exception:
            db.session.rollback()
            return {"message": "Payment failed"}, 500

        return {
            "message": "Payment recorded",
            "total_paid": fee.paid_amount,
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
            return {"message": "Unauthorized"}, 403

        status_filter = request.args.get("status")

        query = Fee.query
        if status_filter:
            query = query.filter_by(status=status_filter)

        fees = query.all()

        return fee_summary_schema.dump(fees, many=True), 200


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

        fee = Fee.query.get(fee_id)
        if not fee:
            return {"message": "Fee not found"}, 404

        if role == "student" and fee.student_id != user_id:
            return {"message": "Unauthorized"}, 403

        result = fee_detail_schema.dump(fee)
        result["payments"] = [
            {
                "payment_id": p.id,
                "amount": p.amount,
                "paid_at": p.paid_at,
                "recorded_by": p.recorded_by
            }
            for p in fee.payments
        ]

        return result, 200


# =====================================================
# STUDENT VIEW OWN FEES
# =====================================================

@fees_ns.route("/my")
class MyFeesAPI(Resource):

    @fees_ns.marshal_list_with(fee_summary_model)
    @fees_ns.response(403, "Unauthorized")
    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "student":
            return {"message": "Unauthorized"}, 403

        student_id = int(get_jwt_identity())

        fees = Fee.query.filter_by(student_id=student_id).all()

        return fee_summary_schema.dump(fees, many=True), 200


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
            return {"message": "Unauthorized"}, 403

        total_assigned = db.session.query(
            func.coalesce(func.sum(Fee.total_amount), 0)
        ).scalar()

        total_collected = db.session.query(
            func.coalesce(func.sum(Fee.paid_amount), 0)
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

