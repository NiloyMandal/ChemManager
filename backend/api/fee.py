from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db, get_user_id
from models import Fee, Payment, User
from schemas.fee_schema import (
    CreateFeeSchema,
    RecordPaymentSchema,
    FeeSummarySchema,
    FeeDetailSchema
)

fees_ns = Namespace("fees", description="Fee Management APIs")

create_fee_schema = CreateFeeSchema()
payment_schema = RecordPaymentSchema()
fee_summary_schema = FeeSummarySchema()
fee_detail_schema = FeeDetailSchema()


# ---------------------------------------------------
# 1️⃣ CREATE FEE RECORD
# ---------------------------------------------------

@fees_ns.route("")
class CreateFeeAPI(Resource):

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


# ---------------------------------------------------
# 2️⃣ RECORD PAYMENT
# ---------------------------------------------------

@fees_ns.route("/<int:fee_id>/pay")
class RecordPaymentAPI(Resource):

    @jwt_required()
    def post(self, fee_id):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        fee = Fee.query.get(fee_id)
        if not fee:
            return {"message": "Fee not found"}, 404

        data = payment_schema.load(request.get_json())

        teacher_id = get_user_id()

        payment = Payment(
            amount=data["amount"],
            recorded_by=teacher_id,
            fee_id=fee.id
        )

        db.session.add(payment)

        # Update fee record
        fee.paid_amount += data["amount"]

        if fee.paid_amount >= fee.total_amount:
            fee.status = "paid"
        elif fee.paid_amount > 0:
            fee.status = "partial"
        else:
            fee.status = "unpaid"

        db.session.commit()

        return {
            "message": "Payment recorded",
            "total_paid": fee.paid_amount,
            "status": fee.status
        }, 201


# ---------------------------------------------------
# 3️⃣ GET ALL FEES (Tutor)
# ---------------------------------------------------

@fees_ns.route("/all")
class GetAllFeesAPI(Resource):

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


# ---------------------------------------------------
# 4️⃣ GET SINGLE FEE
# ---------------------------------------------------

@fees_ns.route("/<int:fee_id>")
class FeeDetailAPI(Resource):

    @jwt_required()
    def get(self, fee_id):

        role = get_jwt().get("role")
        user_id = get_user_id()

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


# ---------------------------------------------------
# 5️⃣ STUDENT VIEW OWN FEES
# ---------------------------------------------------

@fees_ns.route("/my")
class MyFeesAPI(Resource):

    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "student":
            return {"message": "Unauthorized"}, 403

        student_id = get_user_id()

        fees = Fee.query.filter_by(student_id=student_id).all()

        return fee_summary_schema.dump(fees, many=True), 200


# ---------------------------------------------------
# 6️⃣ FEE SUMMARY STATISTICS (Tutor)
# ---------------------------------------------------

@fees_ns.route("/summary")
class FeeSummaryStatsAPI(Resource):

    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        fees = Fee.query.all()

        total_assigned = sum(f.total_amount for f in fees)
        total_collected = sum(f.paid_amount for f in fees)
        total_outstanding = total_assigned - total_collected
        paid_count = sum(1 for f in fees if f.status == "paid")
        partial_count = sum(1 for f in fees if f.status == "partial")
        unpaid_count = sum(1 for f in fees if f.status == "unpaid")

        return {
            "total_assigned": total_assigned,
            "total_collected": total_collected,
            "total_outstanding": total_outstanding,
            "paid_count": paid_count,
            "partial_count": partial_count,
            "unpaid_count": unpaid_count,
        }, 200
