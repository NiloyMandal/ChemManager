import json

BASE_URL = "/api/doubts"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_doubt(client, payload, token=None, raw_auth_header=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if raw_auth_header is not None:
        headers["Authorization"] = raw_auth_header
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)


def test_doubts_create_valid_input_student_success(client, student_token):
    token, _ = student_token

    response = _post_doubt(
        client,
        {
            "question_text": "Number of moles in 18g of water?",
        },
        token=token,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["question_text"].startswith("Number of moles in")
    assert body["status"] == "pending"
    assert body["tutor_reply"] is None
    assert "id" in body
    assert "created_at" in body




def test_doubts_create_empty_question_text(client, student_token):
    token, _ = student_token

    response = _post_doubt(
        client,
        {
            "question_text": "",
        },
        token=token,
    )

    assert response.status_code == 400
    body = response.get_json()
    assert "messages" in body
    assert "question_text" in body["messages"]

def test_doubts_create_forbidden_teacher(client, teacher_token):
    token, _ = teacher_token

    response = _post_doubt(
        client,
        {
            "question_text": "Teacher should not post this doubt",
        },
        token=token,
    )

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only students can post doubts"


def test_doubts_create_forbidden_parent(client, parent_token):
    token, _ = parent_token

    response = _post_doubt(
        client,
        {
            "question_text": "Parent should not post this doubt",
        },
        token=token,
    )

    assert response.status_code == 403
    body = response.get_json()
    assert body["message"] == "Only students can post doubts"
