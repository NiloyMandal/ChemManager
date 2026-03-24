from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt

from extensions import db
from models import User, Role, CoachingClass
from schemas.profile_schema import ProfileResponseSchema
from sqlalchemy.orm import selectinload

student_mgmt_ns = Namespace("students", description="Admin Student Management APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

student_response_model = student_mgmt_ns.model("StudentResponse", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String,
    "phone": fields.String,
    "roll_number": fields.String,
    "class_id": fields.Integer,
    "class_name": fields.String,
    "role": fields.String
})

student_update_model = student_mgmt_ns.model("StudentUpdate", {
    "class_id": fields.Integer(required=False),
    "roll_number": fields.String(required=False),
    "phone": fields.String(required=False),
    "name": fields.String(required=False)
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

profile_response_schema = ProfileResponseSchema()

# =====================================================
# Admin API: List / Filter Students
# =====================================================

@student_mgmt_ns.route("/all")
class StudentListAPI(Resource):

    @student_mgmt_ns.doc(security="Bearer")
    @jwt_required()
    @student_mgmt_ns.marshal_list_with(student_response_model, code=200)
    def get(self):
        """Admin: List all students."""

        claims = get_jwt()
        if claims.get("role") != "teacher":
            student_mgmt_ns.abort(403, "Teacher access required")

        # Join with Role to filter by 'student', with eager loading to avoid N+1
        students = (
            User.query.options(
                selectinload(User.coaching_class),
                selectinload(User.role),
            )
            .join(Role)
            .filter(Role.name == "student")
            .all()
        )
        return profile_response_schema.dump(students, many=True), 200


@student_mgmt_ns.route("/<int:student_id>")
class StudentDetailAPI(Resource):

    @student_mgmt_ns.doc(security="Bearer")
    @jwt_required()
    @student_mgmt_ns.marshal_with(student_response_model, code=200)
    def get(self, student_id):
        """Admin: Get student details."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            student_mgmt_ns.abort(403, "Teacher access required")

        student = db.session.get(User, student_id)
        if not student:
            student_mgmt_ns.abort(404, "Student not found")
        if student.role.name != "student":
            student_mgmt_ns.abort(400, "User is not a student")
        return profile_response_schema.dump(student), 200

    @student_mgmt_ns.doc(security="Bearer")
    @student_mgmt_ns.expect(student_update_model)
    @jwt_required()
    def put(self, student_id):
        """Admin: Update student (batch, roll, etc)."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            student_mgmt_ns.abort(403, "Teacher access required")

        student = db.session.get(User, student_id)
        if not student:
            student_mgmt_ns.abort(404, "Student not found")
        if student.role.name != "student":
            student_mgmt_ns.abort(400, "User is not a student")
        data = request.get_json() or {}

        if "class_id" in data:
            if data["class_id"] is None:
                student.class_id = None
            else:
                # Verify class exists
                cc = db.session.get(CoachingClass, data["class_id"])
                if not cc:
                    student_mgmt_ns.abort(400, "Invalid class_id")
                student.class_id = data["class_id"]

        if "roll_number" in data:
            student.roll_number = data["roll_number"]
        
        if "phone" in data:
            student.phone = data["phone"]

        if "name" in data:
            student.name = data["name"]

        db.session.commit()
        return profile_response_schema.dump(student), 200
