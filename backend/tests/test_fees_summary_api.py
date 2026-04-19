import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Fee, Role, User
from models.fee import Payment

BASE_URL = "/api/fees/summary"


def _get_summary(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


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
        db.session.flush()
        if paid_amount > 0:
            payment = Payment(
                amount=paid_amount,
                recorded_by=student_id,
                fee_id=fee.id,
            )
            db.session.add(payment)
        db.session.commit()
        return fee.id


def test_fees_summary_teacher_gets_correct_aggregates(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_a_id = _create_user_with_token(app, "student")
    _, student_b_id = _create_user_with_token(app, "student")

    _create_fee(app, student_a_id, total_amount=5000.0, paid_amount=5000.0, status="paid")
    _create_fee(app, student_a_id, total_amount=3000.0, paid_amount=1000.0, status="partial")
    _create_fee(app, student_b_id, total_amount=2000.0, paid_amount=0.0, status="unpaid")

    response = _get_summary(client, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()

    assert body["total_assigned"] == 10000.0
    assert body["total_collected"] == 6000.0
    assert body["total_outstanding"] == 4000.0
    assert body["paid_records"] == 1
    assert body["partial_records"] == 1
    assert body["unpaid_records"] == 1


def test_fees_summary_teacher_empty_dataset_returns_zeroes(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")

    response = _get_summary(client, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()

    assert body["total_assigned"] == 0.0
    assert body["total_collected"] == 0.0
    assert body["total_outstanding"] == 0.0
    assert body["paid_records"] == 0
    assert body["partial_records"] == 0
    assert body["unpaid_records"] == 0


def test_fees_summary_response_shape_and_types(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    _create_fee(app, student_id, total_amount=1200.0, paid_amount=200.0, status="partial")

    response = _get_summary(client, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()

    required = {
        "total_assigned",
        "total_collected",
        "total_outstanding",
        "paid_records",
        "partial_records",
        "unpaid_records",
    }
    assert required.issubset(set(body.keys()))
    assert isinstance(body["total_assigned"], float)
    assert isinstance(body["total_collected"], float)
    assert isinstance(body["total_outstanding"], float)
    assert isinstance(body["paid_records"], int)
    assert isinstance(body["partial_records"], int)
    assert isinstance(body["unpaid_records"], int)


def test_fees_summary_forbidden_student(client, student_token):
    token, _ = student_token

    response = _get_summary(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_summary_forbidden_parent(client, parent_token):
    token, _ = parent_token

    response = _get_summary(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"
