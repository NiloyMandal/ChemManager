"""Advanced tests for GET /api/fees/all only."""

import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Fee, Role, User

BASE_URL = "/api/fees/all"


def _get_all_fees(client, token=None, raw_auth_header=None, query=""):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(f"{BASE_URL}{query}", headers=headers)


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


def test_fees_all_teacher_gets_all_records(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_a_id = _create_user_with_token(app, "student")
    _, student_b_id = _create_user_with_token(app, "student")

    fee_a = _create_fee(app, student_a_id, total_amount=5000.0, paid_amount=0.0, status="unpaid")
    fee_b = _create_fee(app, student_b_id, total_amount=4000.0, paid_amount=1000.0, status="partial")

    response = _get_all_fees(client, token=teacher_token)

    assert response.status_code == 200
    data = response.get_json()
    assert isinstance(data, list)

    fee_ids = [row["fee_id"] for row in data]
    assert fee_a in fee_ids
    assert fee_b in fee_ids



def test_fees_all_teacher_empty_when_no_records(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")

    response = _get_all_fees(client, token=teacher_token)

    assert response.status_code == 200
    data = response.get_json()
    assert data == []


def test_fees_all_status_filter_unpaid(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    unpaid_id = _create_fee(app, student_id, total_amount=3000.0, paid_amount=0.0, status="unpaid")
    _create_fee(app, student_id, total_amount=3000.0, paid_amount=500.0, status="partial")

    response = _get_all_fees(client, token=teacher_token, query="?status=unpaid")

    assert response.status_code == 200
    rows = response.get_json()
    assert len(rows) == 1
    assert rows[0]["fee_id"] == unpaid_id
    assert rows[0]["status"] == "unpaid"


def test_fees_all_status_filter_partial(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    _create_fee(app, student_id, total_amount=2000.0, paid_amount=0.0, status="unpaid")
    partial_id = _create_fee(app, student_id, total_amount=2000.0, paid_amount=800.0, status="partial")

    response = _get_all_fees(client, token=teacher_token, query="?status=partial")

    assert response.status_code == 200
    rows = response.get_json()
    assert len(rows) == 1
    assert rows[0]["fee_id"] == partial_id
    assert rows[0]["status"] == "partial"


def test_fees_all_status_filter_paid(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")

    _create_fee(app, student_id, total_amount=1500.0, paid_amount=0.0, status="unpaid")
    paid_id = _create_fee(app, student_id, total_amount=1500.0, paid_amount=1500.0, status="paid")

    response = _get_all_fees(client, token=teacher_token, query="?status=paid")

    assert response.status_code == 200
    rows = response.get_json()
    assert len(rows) == 1
    assert rows[0]["fee_id"] == paid_id
    assert rows[0]["status"] == "paid"



def test_fees_all_forbidden_student(client, student_token):
    token, _ = student_token

    response = _get_all_fees(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_all_forbidden_parent(client, parent_token):
    token, _ = parent_token

    response = _get_all_fees(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"

