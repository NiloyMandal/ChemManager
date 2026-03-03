from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt

from extensions import db, get_user_id
from models import User

profile_ns = Namespace("profile", description="User Profile APIs")


# ---------------------------------------------------
# GET / PUT  Profile
# ---------------------------------------------------
@profile_ns.route("/")
class ProfileAPI(Resource):

    @jwt_required()
    def get(self):
        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role.name if user.role else None,
            "bio": getattr(user, "bio", None),
            "profile_picture": getattr(user, "profile_picture", None),
        }, 200

    @jwt_required()
    def put(self):
        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        data = request.get_json() or {}
        if "name" in data and data["name"]:
            user.name = data["name"]
        if "bio" in data and hasattr(user, "bio"):
            user.bio = data["bio"]

        db.session.commit()
        return {"message": "Profile updated successfully"}, 200


# ---------------------------------------------------
# POST / DELETE  Profile Picture
# ---------------------------------------------------
@profile_ns.route("/picture")
class ProfilePictureAPI(Resource):

    @jwt_required()
    def post(self):
        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        data = request.get_json() or {}
        picture = data.get("picture")
        if not picture:
            return {"message": "picture field is required"}, 400

        if hasattr(user, "profile_picture"):
            user.profile_picture = picture
            db.session.commit()
            return {"message": "Profile picture updated"}, 200
        else:
            return {"message": "Profile picture not supported by this user model"}, 400

    @jwt_required()
    def delete(self):
        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        if hasattr(user, "profile_picture"):
            user.profile_picture = None
            db.session.commit()
            return {"message": "Profile picture removed"}, 200
        else:
            return {"message": "Profile picture not supported"}, 400
