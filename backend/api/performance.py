from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from models import Performance
from schemas.performance_schema import PerformanceResponseSchema

performance_ns = Namespace("performance", description="Performance APIs")

performance_response_schema = PerformanceResponseSchema()


# ---------------------------------------------------
#   View Student Performance (Aggregate)
# ---------------------------------------------------
@performance_ns.route("/")
class ViewPerformanceAPI(Resource):

    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "student":
            return {"message": "Only students allowed"}, 403

        student_id = get_jwt_identity()

        performance = Performance.query.get(student_id)

        if not performance:
            return {
                "student_id": student_id,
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
