import json
from datetime import date, datetime, timezone

import api.task as task_api
from extensions import db
from models import Assignment, Task
from models.coaching_class import CoachingClass
from services.genai_service import GenAIAuthenticationError

BASE_URL = "/api/tasks/weekly-plan"
COMMON_HEADERS = {"Content-Type": "application/json"}


def _post_weekly_plan(client, payload, token=None):
    headers = dict(COMMON_HEADERS)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(BASE_URL, data=json.dumps(payload), headers=headers)

def _create_class(app, class_name):
    with app.app_context():
        coaching_class = CoachingClass(class_name=class_name)
        db.session.add(coaching_class)
        db.session.commit()
        return coaching_class.id


def _create_assignment(app, *, title, deadline, created_by, class_id=None, level=2):
    with app.app_context():
        assignment = Assignment(
            title=title,
            level=level,
            deadline=deadline,
            class_id=class_id,
            created_by=created_by,
        )
        db.session.add(assignment)
        db.session.commit()


def _create_existing_weekly_task(app, *, student_id, week_start, week_end):
    with app.app_context():
        existing = Task(
            task_name="Old Weekly Plan",
            task_description=json.dumps({"weekly_plan": {"Monday": ["old"]}, "raw_text": "old"}),
            start_datetime=datetime.fromisoformat(f"{week_start}T00:00:00+00:00"),
            end_datetime=datetime.fromisoformat(f"{week_end}T23:59:00+00:00"),
            status="completed",
            student_id=student_id,
        )
        db.session.add(existing)
        db.session.commit()
        return existing.id


def _count_tasks_for_student(app, student_id):
    with app.app_context():
        return Task.query.filter_by(student_id=student_id).count()


def _get_task(app, task_id):
    with app.app_context():
        return db.session.get(Task, task_id)


def test_tasks_weekly_plan_student_success_generates_and_stores_plan(client, app, student_token, teacher_token, sample_class, monkeypatch):
    student_jwt, student_id = student_token
    _, teacher_id = teacher_token

    week_start = "2026-03-30"
    week_end = "2026-04-05"

    _create_assignment(
        app,
        title="Class Assignment",
        deadline=datetime(2026, 3, 31, 10, 0),
        created_by=teacher_id,
        class_id=sample_class,
    )
    _create_assignment(
        app,
        title="General Assignment",
        deadline=datetime(2026, 4, 1, 12, 0),
        created_by=teacher_id,
        class_id=None,
    )

    captured = {}

    def _fake_generate_weekly_plan(genai_input):
        captured["input"] = genai_input
        return {
            "weekly_plan": {"Monday": ["Revise thermodynamics"]},
            "raw_text": "Plan generated",
        }

    monkeypatch.setattr(task_api, "generate_weekly_plan", _fake_generate_weekly_plan)

    response = _post_weekly_plan(
        client,
        {
            "week_start": week_start,
            "preferences": "Evening study",
            "assignments": [
                {"title": "UI Assignment", "deadline": "2026-04-02"},
            ],
        },
        token=student_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["student_id"] == student_id
    assert body["week_start"] == week_start
    assert body["week_end"] == week_end
    assert body["weekly_plan"] == {"Monday": ["Revise thermodynamics"]}
    assert body["raw_text"] == "Plan generated"

    assert captured["input"]["student_id"] == student_id
    assert len(captured["input"]["assignments"]) == 3

    created_task = _get_task(app, body["task_id"])
    assert created_task is not None
    assert created_task.student_id == student_id
    assert created_task.status == "pending"


def test_tasks_weekly_plan_dedupes_db_and_ui_assignments(client, app, student_token, teacher_token, sample_class, monkeypatch):
    student_jwt, _ = student_token
    _, teacher_id = teacher_token

    _create_assignment(
        app,
        title="Duplicate Assignment",
        deadline=datetime(2026, 4, 2, 9, 0),
        created_by=teacher_id,
        class_id=sample_class,
    )

    captured = {}

    def _fake_generate_weekly_plan(genai_input):
        captured["assignments"] = genai_input["assignments"]
        return {"weekly_plan": {}, "raw_text": None}

    monkeypatch.setattr(task_api, "generate_weekly_plan", _fake_generate_weekly_plan)

    response = _post_weekly_plan(
        client,
        {
            "week_start": "2026-03-30",
            "assignments": [
                {"title": "Duplicate Assignment", "deadline": "2026-04-02"},
                {"title": "Duplicate Assignment", "deadline": "2026-04-02"},
            ],
        },
        token=student_jwt,
    )

    assert response.status_code == 201
    assert len(captured["assignments"]) == 1
    assert captured["assignments"][0]["title"] == "Duplicate Assignment"
    assert captured["assignments"][0]["deadline"] == "2026-04-02"


def test_tasks_weekly_plan_updates_existing_same_week_task(client, app, student_token, monkeypatch):
    student_jwt, student_id = student_token
    existing_id = _create_existing_weekly_task(
        app,
        student_id=student_id,
        week_start="2026-03-30",
        week_end="2026-04-05",
    )

    def _fake_generate_weekly_plan(_):
        return {"weekly_plan": {"Tuesday": ["New task"]}, "raw_text": "updated"}

    monkeypatch.setattr(task_api, "generate_weekly_plan", _fake_generate_weekly_plan)

    response = _post_weekly_plan(
        client,
        {"week_start": "2026-03-30"},
        token=student_jwt,
    )

    assert response.status_code == 201
    body = response.get_json()
    assert body["task_id"] == existing_id
    assert _count_tasks_for_student(app, student_id) == 1

    stored = _get_task(app, existing_id)
    assert stored.status == "pending"
    assert "Weekly Study Plan (2026-03-30 to 2026-04-05)" in stored.task_name


def test_tasks_weekly_plan_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _post_weekly_plan(client, {"week_start": "2026-03-30"}, token=teacher_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students can generate weekly plans"


def test_tasks_weekly_plan_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _post_weekly_plan(client, {"week_start": "2026-03-30"}, token=parent_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students can generate weekly plans"


def test_tasks_weekly_plan_validation_error_returns_400(client, student_token):
    student_jwt, _ = student_token

    response = _post_weekly_plan(
        client,
        {
            "daily_available_hours": {"Funday": 3.0},
        },
        token=student_jwt,
    )

    assert response.status_code == 400
    assert "Validation error" in response.get_json()["message"]


def test_tasks_weekly_plan_ai_failure_returns_500(client, student_token, monkeypatch):
    student_jwt, _ = student_token

    def _fake_generate_weekly_plan(_):
        raise RuntimeError("AI down")

    monkeypatch.setattr(task_api, "generate_weekly_plan", _fake_generate_weekly_plan)

    response = _post_weekly_plan(
        client,
        {"week_start": "2026-03-30"},
        token=student_jwt,
    )

    assert response.status_code == 500
    assert "Failed to generate study plan" in response.get_json()["message"]


def test_tasks_weekly_plan_provider_auth_failure_returns_502(client, student_token, monkeypatch):
    student_jwt, _ = student_token

    def _reject_provider_auth(_):
        raise GenAIAuthenticationError("provider rejected token")

    monkeypatch.setattr(task_api, "generate_weekly_plan", _reject_provider_auth)

    response = _post_weekly_plan(
        client,
        {"week_start": date.today().isoformat()},
        token=student_jwt,
    )

    assert response.status_code == 502
    assert "AIPIPE_TOKEN" in response.get_json()["message"]
