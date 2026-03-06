from flask import request
from flask_restx import Namespace, Resource, fields
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token

from datetime import datetime, timezone

from extensions import db
from models import User, Role
from schemas.auth_schema import (
    LoginSchema,
    RegisterSchema,
    AuthResponseSchema
)

auth_ns = Namespace("auth", description="Authentication APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

login_model = auth_ns.model("LoginRequest", {
    "email": fields.String(required=True),
    "password": fields.String(required=True)
})

register_model = auth_ns.model("RegisterRequest", {
    "name": fields.String(required=True),
    "email": fields.String(required=True),
    "password": fields.String(required=True),
    "role": fields.String(required=True)
})

auth_response_model = auth_ns.model("AuthResponse", {
    "token": fields.String,
    "email": fields.String,
    "role": fields.String,
    "id": fields.Integer,
    "name": fields.String
})

message_response_model = auth_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

login_schema = LoginSchema()
register_schema = RegisterSchema()
auth_response_schema = AuthResponseSchema()

# =====================================================
# LOGIN
# =====================================================

@auth_ns.route("/login")
class LoginAPI(Resource):

    @auth_ns.expect(login_model)
    @auth_ns.doc(security="Bearer")
    @auth_ns.marshal_with(auth_response_model, code=200)
    @auth_ns.response(404, "User not found")
    @auth_ns.response(400, "Wrong password")
    def post(self):

        data = login_schema.load(request.get_json())

        user = User.query.filter_by(email=data["email"]).first()
        if not user:
            return {"message": "User not found"}, 404

        if not check_password_hash(user.password_hash, data["password"]):
            return {"message": "Wrong password"}, 400

        user.logged_at = datetime.now(timezone.utc)
        db.session.commit()

        role_name = user.role.name

        token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": role_name}
        )

        response_data = {
            "token": token,
            "email": user.email,
            "role": role_name,
            "id": user.id,
            "name": user.name
        }

        return response_data, 200


# =====================================================
# REGISTER
# =====================================================

@auth_ns.route("/register")
class RegisterAPI(Resource):

    @auth_ns.expect(register_model)
    @auth_ns.marshal_with(message_response_model, code=201)
    @auth_ns.response(403, "You cannot register as Admin")
    @auth_ns.response(409, "User already exists")
    @auth_ns.response(400, "Invalid role")
    def post(self):

        data = register_schema.load(request.get_json())

        if data["role"].lower() == "teacher":
            return {"message": "You cannot register as Teacher"}, 403

        if User.query.filter_by(email=data["email"]).first():
            return {"message": "User already exists"}, 409

        role = Role.query.filter_by(name=data["role"].lower()).first()
        if not role:
            return {"message": "Invalid role"}, 400

        new_user = User(
            name=data["name"],
            email=data["email"],
            password_hash=generate_password_hash(data["password"]),
            role=role
        )

        db.session.add(new_user)
        db.session.commit()

        return {"message": "Registered Successfully"}, 201


