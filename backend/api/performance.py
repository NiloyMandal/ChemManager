from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models import User, Performance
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
