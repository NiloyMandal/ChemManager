from flask import request
from flask_restx import Namespace, Resource
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token

from datetime import datetime, timezone

from extensions import db
from models import User, Role


auth_ns = Namespace("auth", description="Authentication APIs")


# ---------------- LOGIN ----------------

@auth_ns.route("/login")
class LoginAPI(Resource):

    def post(self):
        data = request.get_json()

        email = data.get("email")
        password = data.get("password")

        if not email or not password:
            return {"message": "Invalid inputs"}, 400

        user = User.query.filter_by(email=email).first()
        if not user:
            return {"message": "User not found"}, 404

        if not check_password_hash(user.password_hash, password):
            return {"message": "Wrong password"}, 400

        user.logged_at = datetime.now(timezone.utc)
        db.session.commit()

        role_name = user.role.name

        token = create_access_token(
            identity=user.id,
            additional_claims={"role": role_name}
        )

        return {
            "token": token,
            "email": user.email,
            "role": role_name,
            "id": user.id,
            "name": user.name
        }, 200


# ---------------- REGISTER ----------------

@auth_ns.route("/register")
class RegisterAPI(Resource):

    def post(self):
        data = request.get_json()

        name = data.get("name")
        email = data.get("email")
        password = data.get("password")
        role_name = data.get("role")

        if not name or not email or not password or not role_name:
            return {"message": "Invalid inputs"}, 400

        if role_name.lower() == "admin":
            return {"message": "You cannot register as Admin"}, 403

        if User.query.filter_by(email=email).first():
            return {"message": "User already exists"}, 409

        role = Role.query.filter_by(name=role_name.lower()).first()
        if not role:
            return {"message": "Invalid role"}, 400

        new_user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password),
            role=role
        )

        db.session.add(new_user)
        db.session.commit()

        return {"message": "Registered Successfully"}, 201
