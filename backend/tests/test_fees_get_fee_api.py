import uuid

from flask_jwt_extended import create_access_token
from werkzeug.security import generate_password_hash

from extensions import db
from models import Fee, Role, User

BASE_URL = "/api/fees"


def _get_fee(client, fee_id_or_path, token=None, raw_auth_header=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.get(f"{BASE_URL}/{fee_id_or_path}", headers=headers)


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


def test_fees_get_fee_teacher_success(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")
    _, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=5000.0, paid_amount=1200.0, status="partial")

    response = _get_fee(client, fee_id, token=teacher_token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["fee_id"] == fee_id
    assert body["student_id"] == student_id
    assert body["status"] == "partial"


def test_fees_get_fee_student_own_fee_success(client, app):
    student_token, student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, student_id, total_amount=3000.0, paid_amount=0.0, status="unpaid")

    response = _get_fee(client, fee_id, token=student_token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["fee_id"] == fee_id
    assert body["student_id"] == student_id


def test_fees_get_fee_student_other_fee_forbidden(client, app):
    student_token, _ = _create_user_with_token(app, "student")
    _, other_student_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, other_student_id, total_amount=2500.0, paid_amount=0.0, status="unpaid")

    response = _get_fee(client, fee_id, token=student_token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_get_fee_parent_child_fee_success(client, app):
    parent_token, parent_id = _create_user_with_token(app, "parent")
    _, child_id = _create_user_with_token(app, "student", parent_id=parent_id)
    fee_id = _create_fee(app, child_id, total_amount=2000.0, paid_amount=500.0, status="partial")

    response = _get_fee(client, fee_id, token=parent_token)

    assert response.status_code == 200
    body = response.get_json()
    assert body["fee_id"] == fee_id
    assert body["student_id"] == child_id


def test_fees_get_fee_parent_non_child_fee_forbidden(client, app):
    parent_token, _ = _create_user_with_token(app, "parent")
    _, non_child_id = _create_user_with_token(app, "student")
    fee_id = _create_fee(app, non_child_id, total_amount=2000.0, paid_amount=0.0, status="unpaid")

    response = _get_fee(client, fee_id, token=parent_token)

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_get_fee_not_found(client, app):
    teacher_token, _ = _create_user_with_token(app, "teacher")

    response = _get_fee(client, 999999, token=teacher_token)

    assert response.status_code == 404
    body = response.get_json()
    assert "Fee not found" in body["message"]

