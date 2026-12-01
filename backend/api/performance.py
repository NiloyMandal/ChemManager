from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models import (
    Assignment,
    AssignmentAttempt,
    Attendance,
    Doubt,
    Experiment,
    ExperimentAttempt,
    Performance,
    User,
)
from services.genai_service import generate_performance_insights
from api._ai_helpers import run_ai_with_abort
from schemas.performance_schema import PerformanceResponseSchema, PerformanceListSchema

performance_ns = Namespace("performance", description="Performance APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

performance_model = performance_ns.model("PerformanceResponse", {

    "student_id": fields.Integer,
    "student_name": fields.String,
    "class_name": fields.String,

    "total_assignment_score": fields.Float,
    "total_assignment_max_score": fields.Float,
    "assignment_average": fields.Float,

    "total_experiment_score": fields.Float,
    "total_experiment_max_score": fields.Float,
    "experiment_average": fields.Float,

    "overall_average": fields.Float,
    "last_updated": fields.DateTime
})

message_response_model = performance_ns.model("MessageResponse", {
    "message": fields.String
})

performance_list_model = performance_ns.model("PerformanceListResponse", {
    "performances": fields.List(fields.Nested(performance_model))
})

# =====================================================
# Marshmallow Schema
# =====================================================

performance_response_schema = PerformanceResponseSchema()
performance_list_schema = PerformanceListSchema()


# =====================================================
# View Student's Performance (Aggregate)
# =====================================================

@performance_ns.route("")
class ViewPerformanceAPI(Resource):

    @performance_ns.doc(security="Bearer")
    @jwt_required()
    @performance_ns.response(200, "Success (student)", performance_model)
    @performance_ns.response(200, "Success (parent)", performance_list_model)
    @performance_ns.response(403, "Only Parent/Student allowed")
    def get(self):
        """
        Return performance:
        - Student → their own
        - Parent → all children
        """

        jwt_data = get_jwt()
        role = jwt_data.get("role")
        user_id = int(get_jwt_identity())

        # =====================================================================
        # STUDENT → Return Single Performance
        # =====================================================================
        if role == "student":
            performance = db.session.get(Performance, user_id)

            if not performance:
                # Return default values if no performance record exists
                user = db.session.get(User, user_id)
                return {
                    "student_id": user_id,
                    "student_name": user.name if user else "",
                    "class_name": user.coaching_class.class_name if user and user.coaching_class else "",
                    "total_assignment_score": 0,
                    "total_assignment_max_score": 0,
                    "assignment_average": 0,
                    "total_experiment_score": 0,
                    "total_experiment_max_score": 0,
                    "experiment_average": 0,
                    "overall_average": 0,
                    "last_updated": None
                }, 200

            return performance_response_schema.dump(performance), 200
        # =====================================================================
        # PARENT → Return ALL Children’s Performance
        # =====================================================================
        elif role == "parent":

            # Fetch all children fast
            children = User.query.filter_by(parent_id=user_id).all()

            if not children:
                return {"performances": []}, 200

            child_ids = [child.id for child in children]

            # Query all performances in 1 DB call
            performances = Performance.query.filter(
                Performance.student_id.in_(child_ids)
            ).all()

            results = performance_response_schema.dump(performances, many=True)

            return {"performances": results}, 200

        # =====================================================================
        # OTHER ROLES → Forbidden
        # =====================================================================
        performance_ns.abort(403, "Unauthorized")


def _build_student_performance_context(student: User) -> dict:
    """Gather student performance, recent attempts, doubts, and attendance for AI analysis."""
    perf = db.session.get(Performance, student.id)
    attempts = (
        AssignmentAttempt.query.filter_by(student_id=student.id)
        .order_by(AssignmentAttempt.attempted_at.desc())
        .limit(10)
        .all()
    )
    assignment_ids = {a.assignment_id for a in attempts}
    assignment_titles = {}
    if assignment_ids:
        for a in Assignment.query.filter(Assignment.id.in_(assignment_ids)).all():
            assignment_titles[a.id] = a.title

    exp_attempts = (
        ExperimentAttempt.query.filter_by(student_id=student.id)
        .order_by(ExperimentAttempt.started_at.desc())
        .limit(5)
        .all()
    )
    exp_ids = {e.experiment_id for e in exp_attempts if e.experiment_id}
    exp_titles = {}
    if exp_ids:
        for exp in Experiment.query.filter(Experiment.id.in_(exp_ids)).all():
            exp_titles[exp.id] = exp.title

    pending_doubts = Doubt.query.filter_by(student_id=student.id, status="pending").count()
    att_total = Attendance.query.filter_by(student_id=student.id).count()
    att_present = Attendance.query.filter_by(student_id=student.id, status="present").count()

    return {
        "student_name": student.name,
        "assignment_average": round(perf.assignment_average or 0, 2) if perf else 0,
        "experiment_average": round(perf.experiment_average or 0, 2) if perf else 0,
        "overall_average": round(perf.overall_average or 0, 2) if perf else 0,
        "recent_assignments": [
            {
                "title": assignment_titles.get(a.assignment_id, f"Assignment #{a.assignment_id}"),
                "score": a.score,
                "max_score": a.max_score,
                "percentage": round(a.percentage or 0, 1),
            }
            for a in attempts
        ],
        "recent_experiments": [
            {
                "title": exp_titles.get(e.experiment_id, f"Experiment #{e.experiment_id}"),
                "score": e.score,
                "max_score": e.max_score,
                "mode": e.mode,
            }
            for e in exp_attempts
        ],
        "pending_doubts_count": pending_doubts,
        "attendance": {
            "present": att_present,
            "total": att_total,
            "percentage": round((att_present / att_total) * 100, 1) if att_total else None,
        },
    }


@performance_ns.route("/ai-insights")
class AIPerformanceInsightsAPI(Resource):

    @performance_ns.doc(security="Bearer")
    @performance_ns.response(403, "Unauthorized")
    @performance_ns.response(404, "Student not found")
    @jwt_required()
    def post(self):
        """Generate natural-language performance insights for student or parent."""
        role = get_jwt().get("role")
        user_id = int(get_jwt_identity())

        if role == "student":
            student = db.session.get(User, user_id)
            if not student:
                performance_ns.abort(404, "Student not found")
            context = _build_student_performance_context(student)
            insights = run_ai_with_abort(
                performance_ns, generate_performance_insights, context, "student"
            )
            return {
                "student_id": student.id,
                "student_name": student.name,
                **insights,
            }, 200

        if role == "parent":
            payload = request.get_json(silent=True) or {}
            requested_id = payload.get("student_id")
            children = User.query.filter_by(parent_id=user_id).all()
            if not children:
                return {
                    "student_id": None,
                    "student_name": None,
                    "summary": "No linked student accounts were found for this parent profile yet.",
                    "strengths": [],
                    "focus_areas": [],
                    "action_items": [],
                    "suggested_weak_topics": [],
                }, 200

            if requested_id is not None:
                student = next((c for c in children if c.id == int(requested_id)), None)
                if not student:
                    performance_ns.abort(403, "You can only view insights for your linked children")
            else:
                student = children[0]

            context = _build_student_performance_context(student)
            insights = run_ai_with_abort(
                performance_ns, generate_performance_insights, context, "parent"
            )
            return {
                "student_id": student.id,
                "student_name": student.name,
                **insights,
            }, 200

        performance_ns.abort(403, "Only students and parents can access AI insights")
