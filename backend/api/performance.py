from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db, get_user_id
from models.assignment import Performance
from models.experiment import ExperimentAttempt

performance_ns = Namespace("performance", description="Performance Tracking APIs")

@performance_ns.route("/")
class OverallPerformanceAPI(Resource):

    @jwt_required()
    def get(self):
        user_role = get_jwt().get("role")
        
        # Determine which student's data is being requested
        # Students can only see their own, Parents can see their child's (using student_id param if provided, else defaults to their own if they are a student)
        student_id = get_user_id()

        # For parents, they might pass a student_id in query params. If not, we still need a valid student_id.
        if user_role == "parent":
            req_student_id = request.args.get("student_id")
            if req_student_id:
                student_id = int(req_student_id)
            else:
                return {"message": "student_id query parameter is required for parents"}, 400
        elif user_role != "student":
            return {"message": "Only students and parents are allowed"}, 403

        # 1. Calculate Assignment Performance
        # Assuming score is 1.0 for correct and 0.0 for incorrect
        assignment_records = Performance.query.filter_by(student_id=student_id).all()
        total_assignments = len(assignment_records)
        assignment_score = sum(r.score for r in assignment_records) if total_assignments > 0 else 0
        assignment_avg = (assignment_score / total_assignments) * 100 if total_assignments > 0 else 0

        # 2. Calculate Experiment Performance
        experiment_records = ExperimentAttempt.query.filter_by(student_id=student_id, is_submitted=True).all()
        # Only count graded attempts (exam or practice)
        graded_experiments = [r for r in experiment_records if r.mode in ["practice", "exam"]]
        total_experiments = len(graded_experiments)
        experiment_total_score = sum(r.score for r in graded_experiments if r.score is not None)
        experiment_avg = (experiment_total_score / total_experiments) if total_experiments > 0 else 0

        # 3. Overall Average
        # Give equal weight to assignments and experiments if both exist
        if total_assignments > 0 and total_experiments > 0:
            overall_avg = (assignment_avg + experiment_avg) / 2
        elif total_assignments > 0:
            overall_avg = assignment_avg
        elif total_experiments > 0:
            overall_avg = experiment_avg
        else:
            overall_avg = 0

        return {
            "assignment_average": round(assignment_avg, 2),
            "experiment_average": round(experiment_avg, 2),
            "overall_average": round(overall_avg, 2),
            "assignment_count": total_assignments,
            "experiment_count": total_experiments
        }, 200
