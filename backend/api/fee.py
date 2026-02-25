from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from datetime import datetime
from extensions import db
from models import Fee, Payment, User


fees_ns = Namespace("fees", description="Fee Management APIs")


# ---------------------------------------------------
# 1️⃣ CREATE FEE RECORD (Tutor Only)
# ---------------------------------------------------

@fees_ns.route("")
class CreateFeeAPI(Resource):

    @jwt_required()
    def post(self):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        data = request.get_json()

        student_id = data.get("student_id")
        total_amount = data.get("total_amount")
        due_date = data.get("due_date")  # ISO format expected

        if not student_id or not total_amount:
            return {"message": "Missing required fields"}, 400

        student = User.query.get(student_id)
        if not student:
            return {"message": "Student not found"}, 404

        parsed_due_date = None
        if due_date:
            parsed_due_date = datetime.fromisoformat(due_date)

        fee = Fee(
            student_id=student_id,
            total_amount=total_amount,
            paid_amount=0,
            due_date=parsed_due_date,
            status="unpaid"
        )

        db.session.add(fee)
        db.session.commit()

        return {
            "message": "Fee record created successfully",
            "fee_id": fee.id
        }, 201


# ---------------------------------------------------
# 2️⃣ RECORD PAYMENT (Creates Payment Transaction)
# ---------------------------------------------------

@fees_ns.route("/<int:fee_id>/pay")
class RecordPaymentAPI(Resource):

    @jwt_required()
    def post(self, fee_id):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        fee = Fee.query.get(fee_id)
        if not fee:
            return {"message": "Fee not found"}, 404

        data = request.get_json()
        amount = data.get("amount")

        if not amount or amount <= 0:
            return {"message": "Invalid payment amount"}, 400

        teacher_id = get_jwt_identity()

        # Create Payment record
        payment = Payment(
            amount=amount,
            recorded_by=teacher_id,
            fee_id=fee.id
        )

        db.session.add(payment)

        # Update master fee record
        fee.paid_amount += amount

        if fee.paid_amount >= fee.total_amount:
            fee.status = "paid"
        elif fee.paid_amount > 0:
            fee.status = "partial"
        else:
            fee.status = "unpaid"

        db.session.commit()

        return {
            "message": "Payment recorded successfully",
            "total_paid": fee.paid_amount,
            "status": fee.status
        }, 201


# ---------------------------------------------------
# 3️⃣ GET ALL FEES (Tutor Dashboard View)
# ---------------------------------------------------

@fees_ns.route("/all")
class GetAllFeesAPI(Resource):

    @jwt_required()
    def get(self):

        claims = get_jwt()
        if claims.get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        status_filter = request.args.get("status")

        query = Fee.query

        if status_filter:
            query = query.filter_by(status=status_filter)

        fees = query.all()

        result = []
        for fee in fees:
            result.append({
                "fee_id": fee.id,
                "student_id": fee.student_id,
                "student_name": fee.student.name,
                "total_amount": fee.total_amount,
                "paid_amount": fee.paid_amount,
                "status": fee.status,
                "due_date": fee.due_date,
                "created_at": fee.created_at
            })

        return result, 200


# ---------------------------------------------------
# 4️⃣ GET SINGLE FEE WITH PAYMENT HISTORY
# ---------------------------------------------------

@fees_ns.route("/<int:fee_id>")
class FeeDetailAPI(Resource):

    @jwt_required()
    def get(self, fee_id):

        claims = get_jwt()
        role = claims.get("role")
        user_id = get_jwt_identity()

        fee = Fee.query.get(fee_id)
        if not fee:
            return {"message": "Fee not found"}, 404

        # Students can only view their own fee
        if role == "student" and fee.student_id != user_id:
            return {"message": "Unauthorized"}, 403

        payments_list = []
        for payment in fee.payments:
            payments_list.append({
                "payment_id": payment.id,
                "amount": payment.amount,
                "paid_at": payment.paid_at,
                "recorded_by": payment.recorded_by
            })

        return {
            "fee_id": fee.id,
            "student_id": fee.student_id,
            "student_name": fee.student.name,
            "total_amount": fee.total_amount,
            "paid_amount": fee.paid_amount,
            "status": fee.status,
            "due_date": fee.due_date,
            "created_at": fee.created_at,
            "payments": payments_list
        }, 200


# ---------------------------------------------------
# 5️⃣ STUDENT VIEW OWN FEES
# ---------------------------------------------------

@fees_ns.route("/my")
class MyFeesAPI(Resource):

    @jwt_required()
    def get(self):

        claims = get_jwt()
        if claims.get("role") != "student":
            return {"message": "Unauthorized"}, 403

        student_id = get_jwt_identity()

        fees = Fee.query.filter_by(student_id=student_id).all()

        result = []
        for fee in fees:
            result.append({
                "fee_id": fee.id,
                "total_amount": fee.total_amount,
                "paid_amount": fee.paid_amount,
                "status": fee.status,
                "due_date": fee.due_date
            })

        return result, 200
