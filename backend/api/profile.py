from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required

from extensions import db, get_user_id
from models import User
from schemas.profile_schema import ProfileResponseSchema, ProfileUpdateSchema

profile_ns = Namespace("profile", description="User Profile APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

profile_response_model = profile_ns.model("ProfileResponse", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String,
    "role": fields.String,
})

profile_update_model = profile_ns.model("ProfileUpdate", {
    "name": fields.String(required=False),
})

message_response_model = profile_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

profile_response_schema = ProfileResponseSchema()
profile_update_schema = ProfileUpdateSchema()


# =====================================================
# GET / PUT  Profile
# =====================================================

@profile_ns.route("/")
class ProfileAPI(Resource):

    @profile_ns.doc(security="Bearer")
    @jwt_required()
    @profile_ns.marshal_with(profile_response_model, code=200, description="User profile")
    def get(self):
        """Return the authenticated user's profile."""

        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        return profile_response_schema.dump(user), 200

    @profile_ns.doc(security="Bearer")
    @profile_ns.expect(profile_update_model)
    @jwt_required()
    @profile_ns.marshal_with(message_response_model, code=200, description="Profile updated")
    @profile_ns.response(404, "User not found")
    def put(self):
        """Update the authenticated user's profile."""

        user = User.query.get(get_user_id())
        if not user:
            return {"message": "User not found"}, 404

        data = profile_update_schema.load(request.get_json())

        if "name" in data and data["name"]:
            user.name = data["name"]

        db.session.commit()
        return {"message": "Profile updated successfully"}, 200
