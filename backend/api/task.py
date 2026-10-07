import json
import logging
from datetime import date, datetime, time, timedelta, timezone

from flask import request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from flask_restx import Namespace, Resource, fields
from marshmallow import ValidationError
from sqlalchemy import func, or_

from extensions import db
from models import Assignment, Task, User
from schemas.task_schema import WeeklyPlanRequestSchema
from services.genai_service import (
    GeminiRateLimitError,
    GenAIAuthenticationError,
    generate_weekly_plan,
)
from services.guardrails import GuardrailError, check_subject_validity

task_ns = Namespace("tasks", description="Weekly Study Planner APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

assignment_input_model = task_ns.model(
    "PlannerAssignmentInput",
    {
        "title": fields.String(required=True),
        "deadline": fields.Date(required=True),
    },
)

weekly_plan_create_model = task_ns.model(
    "WeeklyPlanCreate",
    {
        "week_start": fields.Date(required=False, description="Defaults to current week Monday"),
        "preferences": fields.String(required=False),
        "performance_summary": fields.String(required=False),
        "issues": fields.String(required=False),
        "subject_priorities": fields.Raw(required=False),
        "daily_available_hours": fields.Raw(required=False),
        "assignments": fields.List(fields.Nested(assignment_input_model), required=False),
    },
)

weekly_plan_response_model = task_ns.model(
    "WeeklyPlanResponse",
    {
        "task_id": fields.Integer,
        "student_id": fields.Integer,
        "week_start": fields.Date,
        "week_end": fields.Date,
        "weekly_plan": fields.Raw,
        "raw_text": fields.String,
    },
)

message_model = task_ns.model("TaskMessage", {"message": fields.String})

create_schema = WeeklyPlanRequestSchema()

_GENERATION_COOLDOWN_SECONDS = 600  # 10 minutes between plan generations per student


def _get_week_range(week_start: date | None) -> tuple[date, date]:
    if week_start is None:
        today = date.today()
        week_start = today - timedelta(days=today.weekday())  # Monday
    week_end = week_start + timedelta(days=6)
    return week_start, week_end


def _fetch_assignment_context(student: User, week_start: date, week_end: date) -> list[dict]:
    query = Assignment.query.filter(Assignment.deadline.isnot(None))

    if student.class_id:
        query = query.filter(
            or_(
                Assignment.class_id == student.class_id,
                Assignment.class_id.is_(None),
            )
        )
    else:
        query = query.filter(Assignment.class_id.is_(None))

    query = query.filter(
        Assignment.deadline >= datetime.combine(week_start, time.min),
        Assignment.deadline <= datetime.combine(week_end, time.max),
    )

    assignments = query.order_by(Assignment.deadline.asc()).all()

    return [
        {
            "title": a.title,
            "deadline": a.deadline.date().isoformat() if a.deadline else None,
        }
        for a in assignments
    ]


@task_ns.route("/weekly-plan")
class WeeklyPlanAPI(Resource):
    @task_ns.expect(weekly_plan_create_model)
    @task_ns.marshal_with(weekly_plan_response_model, code=201)
    @task_ns.response(403, "Only students can generate weekly plans")
    @task_ns.response(500, "Failed to generate weekly plan")
    @jwt_required()
    def post(self):
        claims = get_jwt()
        if claims.get("role") != "student":
            task_ns.abort(403, "Only students can generate weekly plans")

        student_id = int(get_jwt_identity())
        student = db.session.get(User, student_id)
        if not student:
            task_ns.abort(404, "Student not found")

        try:
            data = create_schema.load(request.get_json() or {})
        except ValidationError as err:
            task_ns.abort(400, "Validation error", errors=err.messages)

        subjects = list((data.get("subject_priorities") or {}).keys())
        try:
            check_subject_validity(subjects)
        except GuardrailError as e:
            task_ns.abort(e.status_code, e.message)

        week_start, week_end = _get_week_range(data.get("week_start"))

        existing = (
            Task.query.filter(
                Task.student_id == student_id,
                func.date(Task.start_datetime) == week_start,
                func.date(Task.end_datetime) == week_end,
            )
            .order_by(Task.id.desc())
            .first()
        )

        if existing is None:
            last_task = Task.query.filter_by(student_id=student_id).order_by(Task.created_at.desc()).first()
            if last_task and last_task.created_at:
                last_created = last_task.created_at
                if last_created.tzinfo is None:
                    last_created = last_created.replace(tzinfo=timezone.utc)
                elapsed = (datetime.now(timezone.utc) - last_created).total_seconds()
                if elapsed < _GENERATION_COOLDOWN_SECONDS:
                    remaining = int(_GENERATION_COOLDOWN_SECONDS - elapsed)
                    task_ns.abort(429, f"Please wait {remaining} seconds before generating a new plan.")

        db_assignments = _fetch_assignment_context(student, week_start, week_end)
        ui_assignments = [
            {
                "title": item["title"],
                "deadline": item["deadline"].isoformat(),
            }
            for item in data.get("assignments", [])
        ]

        # Merge DB + UI assignments (dedupe by title+deadline)
        seen = set()
        merged_assignments = []
        for item in db_assignments + ui_assignments:
            key = (item.get("title"), item.get("deadline"))
            if key in seen:
                continue
            seen.add(key)
            merged_assignments.append(item)

        genai_input = {
            "student_id": student_id,
            "week_start": week_start.isoformat(),
            "week_end": week_end.isoformat(),
            "preferences": data.get("preferences"),
            "assignments": merged_assignments,
            "performance_summary": data.get("performance_summary"),
            "issues": data.get("issues"),
            "subject_priorities": data.get("subject_priorities"),
            "daily_available_hours": data.get("daily_available_hours"),
        }

        try:
            ai_result = generate_weekly_plan(genai_input)
        except GenAIAuthenticationError:
            task_ns.abort(
                502,
                "AI provider authentication failed. Check AIPIPE_TOKEN in backend/.env.",
            )
        except GeminiRateLimitError:
            logging.getLogger(__name__).warning("AI plan generation rate limited")
            task_ns.abort(429, "AI service is rate limited. Please try again in a minute.")
        except Exception:
            logging.getLogger(__name__).exception("AI plan generation failed")
            task_ns.abort(500, "Failed to generate study plan. Please try again later.")

        weekly_plan = ai_result.get("weekly_plan", {})
        raw_text = ai_result.get("raw_text")

        start_dt = datetime.combine(week_start, time.min).replace(tzinfo=timezone.utc)
        end_dt = datetime.combine(week_end, time.max).replace(tzinfo=timezone.utc)

        payload_to_store = {
            "weekly_plan": weekly_plan,
            "raw_text": raw_text,
            "input": genai_input,
        }

        if existing:
            existing.task_name = f"Weekly Study Plan ({week_start.isoformat()} to {week_end.isoformat()})"
            existing.task_description = json.dumps(payload_to_store)
            existing.start_datetime = start_dt
            existing.end_datetime = end_dt
            existing.status = "pending"
            task_obj = existing
        else:
            task_obj = Task(
                task_name=f"Weekly Study Plan ({week_start.isoformat()} to {week_end.isoformat()})",
                task_description=json.dumps(payload_to_store),
                start_datetime=start_dt,
                end_datetime=end_dt,
                status="pending",
                student_id=student_id,
            )
            db.session.add(task_obj)

        db.session.commit()

        return {
            "task_id": task_obj.id,
            "student_id": student_id,
            "week_start": week_start.isoformat(),
            "week_end": week_end.isoformat(),
            "weekly_plan": weekly_plan,
            "raw_text": raw_text,
        }, 201


@task_ns.route("/latest")
class LatestWeeklyPlanAPI(Resource):
    @task_ns.marshal_with(weekly_plan_response_model, code=200)
    @task_ns.response(403, "Only students can view weekly plans")
    @task_ns.response(404, "No weekly plan found")
    @jwt_required()
    def get(self):
        claims = get_jwt()
        if claims.get("role") != "student":
            task_ns.abort(403, "Only students can view weekly plans")

        student_id = int(get_jwt_identity())
        task_obj = (
            Task.query.filter_by(student_id=student_id)
            .order_by(Task.created_at.desc(), Task.id.desc())
            .first()
        )

        if not task_obj:
            task_ns.abort(404, "No weekly plan found")

        parsed = {}
        if task_obj.task_description:
            try:
                parsed = json.loads(task_obj.task_description)
            except json.JSONDecodeError:
                parsed = {}

        weekly_plan = parsed.get("weekly_plan", {})
        raw_text = parsed.get("raw_text")

        return {
            "task_id": task_obj.id,
            "student_id": student_id,
            "week_start": task_obj.start_datetime.date().isoformat() if task_obj.start_datetime else None,
            "week_end": task_obj.end_datetime.date().isoformat() if task_obj.end_datetime else None,
            "weekly_plan": weekly_plan,
            "raw_text": raw_text,
        }, 200
