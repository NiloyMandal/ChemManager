
import json

BASE_URL = "/api/coaching"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_coaching(client, payload, token=None, raw_auth_header=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


#  1. Valid minimal input
def test_coaching_create_valid_minimal_input(client, teacher_token):
    token, _ = teacher_token

    response = _post_coaching(
        client,
        {"class_name": "JEE Physics Batch"},
        token=token,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert "id" in body
    assert body["class_name"] == "JEE Physics Batch"


#  2. Valid full input
def test_coaching_create_valid_full_input(client, teacher_token):
    token, _ = teacher_token

    response = _post_coaching(
        client,
        {
            "class_name": "Organic Chemistry Session",
            "session_link": "https://meet.google.com/abc-defg-hij",
            "scheduled_datetime": "2026-04-05T10:30:00",
        },
        token=token,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["class_name"] == "Organic Chemistry Session"
    assert body["session_link"] == "https://meet.google.com/abc-defg-hij"



#  3. Invalid token
def test_coaching_create_invalid_token(client):
    response = _post_coaching(
        client,
        {"class_name": "Bad Token Class"},
        raw_auth_header="Bearer invalid.token.value",
    )

    assert response.status_code == 422
    body = response.get_json()
    assert "msg" in body


#  4. Forbidden role (student)
def test_coaching_create_forbidden_student(client, student_token):
    token, _ = student_token

    response = _post_coaching(
        client,
        {"class_name": "Student Forbidden"},
        token=token,
    )

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only tutor can create sessions"

