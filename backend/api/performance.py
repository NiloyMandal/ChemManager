from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from models import Performance
from schemas.performance_schema import PerformanceResponseSchema

performance_ns = Namespace("performance", description="Performance APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

performance_model = performance_ns.model("PerformanceResponse", {

    "student_id": fields.Integer,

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

# =====================================================
# Marshmallow Schema
# =====================================================

performance_response_schema = PerformanceResponseSchema()

# =====================================================
# View Student Performance (Aggregate)
# =====================================================

@performance_ns.route("/")
class ViewPerformanceAPI(Resource):

    @performance_ns.marshal_with(performance_model)
    @performance_ns.response(403, "Only students allowed")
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
