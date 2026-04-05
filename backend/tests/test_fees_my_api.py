import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Fee, Role, User

BASE_URL = "/api/fees/my"


def _get_my_fees(client, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(BASE_URL, headers=headers)


def _create_user_with_token(app, role_name, parent_id=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        tag = uuid.uuid4().hex[:8]
        user = User(
            name=f"{role_name.title()} {tag}",
            email=f"{role_name}-{tag}@study.com",
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            parent_id=parent_id,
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


def test_fees_my_student_gets_only_own_fees(client, app):
    student_token, student_id = _create_user_with_token(app, "student")
    _, other_student_id = _create_user_with_token(app, "student")

    own_fee_1 = _create_fee(app, student_id, total_amount=5000.0, paid_amount=0.0, status="unpaid")
    own_fee_2 = _create_fee(app, student_id, total_amount=3000.0, paid_amount=1000.0, status="partial")
    _create_fee(app, other_student_id, total_amount=4000.0, paid_amount=0.0, status="unpaid")

    response = _get_my_fees(client, token=student_token)

    assert response.status_code == 200
    rows = response.get_json()
    assert isinstance(rows, list)

    fee_ids = [r["fee_id"] for r in rows]
    assert own_fee_1 in fee_ids
    assert own_fee_2 in fee_ids
    assert len(fee_ids) == 2


def test_fees_my_student_empty_when_no_fees(client, app):
    student_token, _ = _create_user_with_token(app, "student")

    response = _get_my_fees(client, token=student_token)

    assert response.status_code == 200
    rows = response.get_json()
    assert rows == []


def test_fees_my_parent_gets_children_fees(client, app):
    parent_token, parent_id = _create_user_with_token(app, "parent")
    _, child1_id = _create_user_with_token(app, "student", parent_id=parent_id)
    _, child2_id = _create_user_with_token(app, "student", parent_id=parent_id)
    _, non_child_id = _create_user_with_token(app, "student")

    child_fee_1 = _create_fee(app, child1_id, total_amount=2500.0, paid_amount=500.0, status="partial")
    child_fee_2 = _create_fee(app, child2_id, total_amount=3500.0, paid_amount=0.0, status="unpaid")
    _create_fee(app, non_child_id, total_amount=4500.0, paid_amount=0.0, status="unpaid")

    response = _get_my_fees(client, token=parent_token)

    assert response.status_code == 200
    rows = response.get_json()
    fee_ids = [r["fee_id"] for r in rows]
    assert child_fee_1 in fee_ids
    assert child_fee_2 in fee_ids
    assert len(fee_ids) == 2

def test_fees_my_forbidden_teacher(client, teacher_token):
    token, _ = teacher_token

    response = _get_my_fees(client, token=token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"
