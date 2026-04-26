import json

BASE_URL = "/api/fees"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_fee(client, payload, token=None, raw_auth_header=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def test_fees_create_valid_input_teacher_success(client, teacher_token, student_token):
    teacher_auth, _ = teacher_token
    _, student_id = student_token

    response = _post_fee(
        client,
        {
            "student_id": student_id,
            "total_amount": 5000.0,
            "due_date": "2026-05-15T09:30:00",
        },
        token=teacher_auth,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Fee record created"
    assert "fee_id" in body


def test_fees_create_valid_without_due_date_teacher_success(client, teacher_token, student_token):
    teacher_auth, _ = teacher_token
    _, student_id = student_token

    response = _post_fee(
        client,
        {
            "student_id": student_id,
            "total_amount": 3000.0,
        },
        token=teacher_auth,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["message"] == "Fee record created"
    assert "fee_id" in body


def test_fees_create_forbidden_student_role(client, student_token):
    student_auth, student_id = student_token

    response = _post_fee(
        client,
        {
            "student_id": student_id,
            "total_amount": 2500.0,
        },
        token=student_auth,
    )

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"


def test_fees_create_forbidden_parent_role(client, parent_token, student_token):
    parent_auth, _ = parent_token
    _, student_id = student_token

    response = _post_fee(
        client,
        {
            "student_id": student_id,
            "total_amount": 2500.0,
        },
        token=parent_auth,
    )

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Unauthorized"



def test_fees_create_nonexistent_student(client, teacher_token):
    teacher_auth, _ = teacher_token

    response = _post_fee(
        client,
        {
            "student_id": 999999,
            "total_amount": 1500.0,
        },
        token=teacher_auth,
    )

    assert response.status_code == 404
    body = response.get_json()
    assert "Student not found" in body["message"]


def test_fees_create_duplicate_payload_creates_multiple_records(client, teacher_token, student_token):
    teacher_auth, _ = teacher_token
    _, student_id = student_token

    payload = {
        "student_id": student_id,
        "total_amount": 4000.0,
        "due_date": "2026-06-01T10:00:00",
    }

    first = _post_fee(client, payload, token=teacher_auth)
    second = _post_fee(client, payload, token=teacher_auth)

    assert first.status_code == 201
    assert second.status_code == 201

    first_body = first.get_json()
    second_body = second.get_json()
    assert first_body["fee_id"] != second_body["fee_id"]
