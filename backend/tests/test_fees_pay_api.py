import json
import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Fee, Payment, Role, User

BASE_URL = "/api/fees"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_pay(client, fee_id_or_path, payload, token=None, raw_auth_header=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.post(f"{BASE_URL}/{fee_id_or_path}/pay", data=json.dumps(payload), headers=headers)


def _create_user_with_token(app, role_name):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"{role_name.title()} {tag}",
            email=f"{role_name}-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
        )
        db.session.add(user)
        db.session.flush()
        token = create_access_token(identity=str(user.id), additional_claims={"role": role_name})
        db.session.commit()
        return token, user.id


def _create_fee(app, student_id, total_amount, paid_amount=0.0, status="unpaid"):
    with app.app_context():
        fee = Fee(
            student_id=student_id,
            total_amount=total_amount,
            paid_amount=paid_amount,
            status=status,
        )
        db.session.add(fee)
        db.session.commit()
        return fee.id


def _fetch_fee(app, fee_id):
    with app.app_context():
        return db.session.get(Fee, fee_id)


def _count_payments_for_fee(app, fee_id):
    with app.app_context():
        return Payment.query.filter_by(fee_id=fee_id).count()


def test_fees_pay_teacher_partial_payment_success(client, app):
    teacher_token, teacher_id = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=5000.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 2000.0}, token=teacher_token)

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Payment recorded"
    assert body["total_paid"] == 2000.0
    assert body["remaining_amount"] == 3000.0
    assert body["status"] == "partial"

    fee = _fetch_fee(app, fee_id)
    assert fee.paid_amount == 2000.0
    assert fee.status == "partial"
    assert _count_payments_for_fee(app, fee_id) == 1


def test_fees_pay_teacher_full_payment_success(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=1200.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 1200.0}, token=teacher_token)

    assert response.status_code == 201
    body = response.get_json()
    assert body["total_paid"] == 1200.0
    assert body["remaining_amount"] == 0.0
    assert body["status"] == "paid"


def test_fees_pay_student_own_fee_success(client, app):
    student_token, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=800.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 200.0}, token=student_token)

    assert response.status_code == 201
    body = response.get_json()
    assert body["status"] == "partial"
    assert body["total_paid"] == 200.0

def test_fees_pay_student_other_fee_forbidden(client, app):
    student_token, _ = _create_user_with_token(app, "student")
    _, other_student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, other_student_id, total_amount=1000.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 100.0}, token=student_token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_pay_parent_forbidden(client, app):
    parent_token, _ = _create_user_with_token(app, "parent")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=1000.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 100.0}, token=parent_token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_pay_nonexistent_fee_returns_404(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")

    response = _post_pay(client, 999999, {"amount": 100.0}, token=teacher_token)

    assert response.status_code == 404
    body = response.get_json()
    assert "Fee not found" in body["message"]


def test_fees_pay_overpayment_rejected(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=500.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 600.0}, token=teacher_token)

    assert response.status_code == 400
    body = response.get_json()
    assert body["message"] == "Payment exceeds total fee"




def test_fees_pay_boundary_min_amount_success(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=1.0, paid_amount=0.0, status="unpaid")

    response = _post_pay(client, fee_id, {"amount": 0.01}, token=teacher_token)

    assert response.status_code == 201
    body = response.get_json()
    assert body["total_paid"] == 0.01
    assert body["status"] == "partial"

