import json
from datetime import datetime, timedelta, timezone

from extensions import db
from models import Task

BASE_URL = "/api/tasks/latest"


def _get_latest(client, token=None):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.get(BASE_URL, headers=headers)


def _create_task(
    app,
    *,
    student_id,
    weekly_plan=None,
    raw_text=None,
    created_at=None,
    start_datetime=None,
    end_datetime=None,
    task_description_override=None,
):
    if start_datetime is None:
        start_datetime = datetime(2026, 3, 30, 0, 0, tzinfo=timezone.utc)
    if end_datetime is None:
        end_datetime = datetime(2026, 4, 5, 23, 59, tzinfo=timezone.utc)

    if task_description_override is not None:
        task_description = task_description_override
    else:
        task_description = json.dumps(
            {
                "weekly_plan": weekly_plan if weekly_plan is not None else {},
                "raw_text": raw_text,
                "input": {"student_id": student_id},
            }
        )

    with app.app_context():
        task = Task(
            task_name="Weekly Study Plan",
            task_description=task_description,
            start_datetime=start_datetime,
            end_datetime=end_datetime,
            status="pending",
            student_id=student_id,
        )
        if created_at is not None:
            task.created_at = created_at
        db.session.add(task)
        db.session.commit()
        return task.id


def test_tasks_latest_student_success_returns_latest_plan(client, app, student_token):
    student_jwt, student_id = student_token
    weekly_plan = {
        "Monday": ["Revise Stoichiometry", "Solve 10 numericals"],
        "Tuesday": ["Practice equilibrium questions"],
    }
    _create_task(app, student_id=student_id, weekly_plan=weekly_plan, raw_text="Generated plan text")

    response = _get_latest(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["student_id"] == student_id
    assert body["weekly_plan"] == weekly_plan
    assert body["raw_text"] == "Generated plan text"
    assert body["week_start"] == "2026-03-30"
    assert body["week_end"] == "2026-04-05"


def test_tasks_latest_student_no_plan_returns_404(client, student_token):
    student_jwt, _ = student_token

    response = _get_latest(client, token=student_jwt)

    assert response.status_code == 404
    assert "No weekly plan found" in response.get_json()["message"]


def test_tasks_latest_teacher_forbidden(client, teacher_token):
    teacher_jwt, _ = teacher_token

    response = _get_latest(client, token=teacher_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students can view weekly plans"


def test_tasks_latest_parent_forbidden(client, parent_token):
    parent_jwt, _ = parent_token

    response = _get_latest(client, token=parent_jwt)

    assert response.status_code == 403
    assert response.get_json()["message"] == "Only students can view weekly plans"


def test_tasks_latest_returns_most_recent_task_for_student(client, app, student_token):
    student_jwt, student_id = student_token
    now = datetime(2026, 3, 30, 9, 0, tzinfo=timezone.utc)

    _create_task(
        app,
        student_id=student_id,
        weekly_plan={"Monday": ["Old plan"]},
        raw_text="old",
        created_at=now,
    )
    latest_id = _create_task(
        app,
        student_id=student_id,
        weekly_plan={"Monday": ["Latest plan"]},
        raw_text="latest",
        created_at=now + timedelta(minutes=1),
    )

    response = _get_latest(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["task_id"] == latest_id
    assert body["raw_text"] == "latest"
    assert body["weekly_plan"] == {"Monday": ["Latest plan"]}


def test_tasks_latest_handles_invalid_task_description_json(client, app, student_token):
    student_jwt, student_id = student_token
    _create_task(app, student_id=student_id, task_description_override="not-json")

    response = _get_latest(client, token=student_jwt)

    assert response.status_code == 200
    body = response.get_json()
    assert body["weekly_plan"] == {}
    assert body["raw_text"] is None