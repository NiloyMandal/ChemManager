from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt
from marshmallow import ValidationError

from extensions import db
from models import User, Role, CoachingClass
from schemas.profile_schema import ProfileResponseSchema
from schemas.student_management_schema import StudentUpdateSchema
from sqlalchemy.orm import selectinload

student_mgmt_ns = Namespace("students", description="Admin Student Management APIs")

# =====================================================
# SCHEMA INSTANTIATION
# =====================================================
student_update_schema = StudentUpdateSchema()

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
    "role": fields.String,
    "parent_id": fields.Integer,
    "parent_name": fields.String,
    "parent_email": fields.String,
    "parent_phone": fields.String
})

student_update_model = student_mgmt_ns.model("StudentUpdate", {
    "class_id": fields.Integer(required=False),
    "roll_number": fields.String(required=False),
    "phone": fields.String(required=False),
    "name": fields.String(required=False),
    "parent_id": fields.Integer(required=False, description="ID of the parent user")
})

message_response_model = student_mgmt_ns.model("MessageResponse", {
    "message": fields.String
})

parent_response_model = student_mgmt_ns.model("ParentResponse", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String,
    "phone": fields.String,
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
    @student_mgmt_ns.response(200, "Success", [student_response_model])
    @jwt_required()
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
                selectinload(User.parent),
            )
            .join(Role)
            .filter(Role.name == "student")
            .all()
        )

        result = []
        for s in students:
            result.append({
                "id": s.id,
                "name": s.name,
                "email": s.email,
                "phone": s.phone,
                "roll_number": s.roll_number,
                "class_id": s.class_id,
                "class_name": s.coaching_class.class_name if s.coaching_class else None,
                "role": s.role.name if s.role else None,
                "parent_id": s.parent_id,
                "parent_name": s.parent.name if s.parent else None,
                "parent_email": s.parent.email if s.parent else None,
                "parent_phone": s.parent.phone if s.parent else None,
            })
        return result, 200


@student_mgmt_ns.route("/<int:student_id>")
class StudentDetailAPI(Resource):

    @student_mgmt_ns.doc(security="Bearer")
    @student_mgmt_ns.response(200, "Success", student_response_model)
    @jwt_required()
    def get(self, student_id):
        """Admin: Get student details."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            student_mgmt_ns.abort(403, "Teacher access required")

        student = db.session.get(
            User,
            student_id,
            options=[
                selectinload(User.coaching_class),
                selectinload(User.role),
                selectinload(User.parent),
            ],
        )
        if not student:
            student_mgmt_ns.abort(404, "Student not found")
        if student.role.name != "student":
            student_mgmt_ns.abort(400, "User is not a student")

        return {
            "id": student.id,
            "name": student.name,
            "email": student.email,
            "phone": student.phone,
            "roll_number": student.roll_number,
            "class_id": student.class_id,
            "class_name": student.coaching_class.class_name if student.coaching_class else None,
            "role": student.role.name if student.role else None,
            "parent_id": student.parent_id,
            "parent_name": student.parent.name if student.parent else None,
            "parent_email": student.parent.email if student.parent else None,
            "parent_phone": student.parent.phone if student.parent else None,
        }, 200

    @student_mgmt_ns.doc(security="Bearer")
    @student_mgmt_ns.expect(student_update_model)
    @student_mgmt_ns.response(200, "Success", message_response_model)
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

        try:
            data = student_update_schema.load(request.get_json() or {})
        except ValidationError as err:
            student_mgmt_ns.abort(400, "Validation error", errors=err.messages)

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

        if "parent_id" in data:
            if data["parent_id"] is None:
                student.parent_id = None
            else:
                parent = db.session.get(User, data["parent_id"])
                if not parent:
                    student_mgmt_ns.abort(400, "Parent user not found")
                if parent.role.name != "parent":
                    student_mgmt_ns.abort(400, "User is not a parent")
                student.parent_id = data["parent_id"]

        db.session.commit()
        return {"message": "Student updated successfully"}, 200


# =====================================================
# Admin API: List Parents
# =====================================================

@student_mgmt_ns.route("/parents")
class ParentListAPI(Resource):

    @student_mgmt_ns.doc(security="Bearer")
    @student_mgmt_ns.response(200, "Success", [parent_response_model])
    @jwt_required()
    def get(self):
        """Admin: List all parent users."""
        claims = get_jwt()
        if claims.get("role") != "teacher":
            student_mgmt_ns.abort(403, "Teacher access required")

        parents = (
            User.query.options(selectinload(User.role))
            .join(Role)
            .filter(Role.name == "parent")
            .all()
        )

        return [
            {
                "id": p.id,
                "name": p.name,
                "email": p.email,
                "phone": p.phone,
            }
            for p in parents
        ], 200
