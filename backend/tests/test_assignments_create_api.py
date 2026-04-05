"""Basic tests for POST /api/assignments only."""

import json

BASE_URL = "/api/assignments"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_assignment(client, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def test_assignments_create_teacher_success(client, teacher_token):
    token, _ = teacher_token
    response = _post_assignment(client, {"title": "Organic Chemistry Quiz", "level": 3}, token=token)
    assert response.status_code == 201
    body = response.get_json()
    assert body["title"] == "Organic Chemistry Quiz"
    assert body["level"] == 3


def test_assignments_create_teacher_with_class_success(client, teacher_token, sample_class):
    token, _ = teacher_token
    response = _post_assignment(
        client,
        {
            "title": "Class Assignment",
            "level": 2,
            "class_id": sample_class,
            "allow_multiple_attempts": True,
        },
        token=token,
    )
    assert response.status_code == 201
    body = response.get_json()
    assert body["class_id"] == sample_class
    assert body["allow_multiple_attempts"] is True


def test_assignments_create_student_forbidden(client, student_token):
    token, _ = student_token
    response = _post_assignment(client, {"title": "Student Create", "level": 1}, token=token)
    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_create_parent_forbidden(client, parent_token):
    token, _ = parent_token
    response = _post_assignment(client, {"title": "Parent Create", "level": 1}, token=token)
    assert response.status_code == 403
    assert response.get_json()["message"] == "Only tutor allowed"


def test_assignments_create_level_boundary_values_success(client, teacher_token):
    token, _ = teacher_token
    low = _post_assignment(client, {"title": "Low", "level": 1}, token=token)
    high = _post_assignment(client, {"title": "High", "level": 5}, token=token)
    assert low.status_code == 201
    assert high.status_code == 201


def test_assignments_create_duplicate_payload_creates_two_records(client, teacher_token):
    token, _ = teacher_token
    payload = {"title": "Duplicate Payload", "level": 2}
    first = _post_assignment(client, payload, token=token)
    second = _post_assignment(client, payload, token=token)
    assert first.status_code == 201
    assert second.status_code == 201
    assert first.get_json()["id"] != second.get_json()["id"]
