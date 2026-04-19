import uuid

from werkzeug.security import generate_password_hash

from extensions import db
from models import Performance, Role, User

BASE_URL = "/api/performance"


def _get_performance(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_user(app, *, role_name, name, email, class_id=None, parent_id=None):
    with app.app_context():
        role = Role.query.filter_by(name=role_name).first()
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash("Pass12345"),
            role=role,
            class_id=class_id,
            parent_id=parent_id,
        )
        db.session.add(user)
        db.session.commit()
        return user.id


def _create_performance(
    app,
    *,
    student_id,
    total_assignment_score,
    total_assignment_max_score,
    assignment_average,
    total_experiment_score,
    total_experiment_max_score,
    experiment_average,
    overall_average,
):
    with app.app_context():
        perf = Performance(
            student_id=student_id,
            total_assignment_score=total_assignment_score,
            total_assignment_max_score=total_assignment_max_score,
            assignment_average=assignment_average,
            total_experiment_score=total_experiment_score,
            total_experiment_max_score=total_experiment_max_score,
            experiment_average=experiment_average,
            overall_average=overall_average,
        )
        db.session.add(perf)
        db.session.commit()


def test_performance_get_student_returns_own_performance(client, app, student_token):
    student_jwt, student_id = student_token

    _create_performance(
        app,
        student_id=student_id,
        total_assignment_score=85,
        total_assignment_max_score=100,
        assignment_average=85,
        total_experiment_score=42,
        total_experiment_max_score=50,
        experiment_average=84,
        overall_average=84.5,
    )

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["student_id"] == student_id
    assert body["total_assignment_score"] == 85
    assert body["total_assignment_max_score"] == 100
    assert body["assignment_average"] == 85
    assert body["total_experiment_score"] == 42
    assert body["total_experiment_max_score"] == 50
    assert body["experiment_average"] == 84
    assert body["overall_average"] == 84.5


def test_performance_get_student_without_record_returns_default_zeroes(client, student_token):
    student_jwt, student_id = student_token

    response = _get_performance(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["student_id"] == student_id
    assert body["total_assignment_score"] == 0
    assert body["total_assignment_max_score"] == 0
    assert body["assignment_average"] == 0
    assert body["total_experiment_score"] == 0
    assert body["total_experiment_max_score"] == 0
    assert body["experiment_average"] == 0
    assert body["overall_average"] == 0


def test_performance_get_parent_returns_all_children_performances(client, app, parent_token, sample_class):
    parent_jwt, parent_id = parent_token
    tag = uuid.uuid4().hex[:8]

    child2_id = _create_user(
        app,
        role_name="student",
        name="Second Child",
        email=f"second-child-{tag}@study.com",
        class_id=sample_class,
        parent_id=parent_id,
    )

    with app.app_context():
        first_child = User.query.filter_by(parent_id=parent_id).first()
        first_child_id = first_child.id

    _create_performance(
        app,
        student_id=first_child_id,
        total_assignment_score=70,
        total_assignment_max_score=100,
        assignment_average=70,
        total_experiment_score=36,
        total_experiment_max_score=50,
        experiment_average=72,
        overall_average=71,
    )
    _create_performance(
        app,
        student_id=child2_id,
        total_assignment_score=90,
        total_assignment_max_score=100,
        assignment_average=90,
        total_experiment_score=45,
        total_experiment_max_score=50,
        experiment_average=90,
        overall_average=90,
    )

    response = _get_performance(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert "performances" in body
    assert len(body["performances"]) == 2
    returned_ids = {item["student_id"] for item in body["performances"]}
    assert returned_ids == {first_child_id, child2_id}


def test_performance_get_parent_with_no_children_returns_empty_list(client, app):
    from tests.conftest import _make_user

    tag = uuid.uuid4().hex[:8]
    parent_jwt, _ = _make_user(
        app,
        name="No Child Parent",
        email=f"parent-no-child-{tag}@study.com",
        password="ParentPass123",
        role_name="parent",
    )

    response = _get_performance(client, token=parent_jwt)

    assert response.status_code == 200
    assert response.get_json() == {"performances": []}


def test_performance_get_parent_excludes_children_without_performance_records(client, app, parent_token):
    parent_jwt, parent_id = parent_token
    tag = uuid.uuid4().hex[:8]

    with app.app_context():
        child_with_record = User.query.filter_by(parent_id=parent_id).first()
        child_with_record_id = child_with_record.id

    child_without_record_id = _create_user(
        app,
        role_name="student",
        name="No Record Child",
        email=f"no-record-child-{tag}@study.com",
        parent_id=parent_id,
    )

    _create_performance(
        app,
        student_id=child_with_record_id,
        total_assignment_score=60,
        total_assignment_max_score=100,
        assignment_average=60,
        total_experiment_score=30,
        total_experiment_max_score=50,
        experiment_average=60,
        overall_average=60,
    )

    response = _get_performance(client, token=parent_jwt)

    assert response.status_code == 200
    body = response.get_json()
    returned_ids = {item["student_id"] for item in body["performances"]}
    assert child_with_record_id in returned_ids
    assert child_without_record_id not in returned_ids


def test_performance_get_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_performance(client, token=teacher_jwt)

    assert response.status_code == 403


def test_performance_get_unauthenticated_returns_401(client):
    response = _get_performance(client, token=None)

    assert response.status_code == 401
