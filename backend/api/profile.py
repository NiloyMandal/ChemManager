from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db, get_user_id
from models import User
from schemas.profile_schema import ProfileResponseSchema, ProfileUpdateSchema, ChangePasswordSchema

import re
import base64
import binascii

profile_ns = Namespace("profile", description="User Profile APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

profile_response_model = profile_ns.model("ProfileResponse", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String,
    "role": fields.String,
    "bio": fields.String,
    "profile_picture_url": fields.String,
    "phone": fields.String,
    "roll_number": fields.String,
    "class_id": fields.Integer,
    "class_name": fields.String,
    "created_at": fields.DateTime,
})

profile_update_model = profile_ns.model("ProfileUpdate", {
    "name": fields.String(required=False),
    "bio": fields.String(required=False),
    "phone": fields.String(required=False),
})

message_response_model = profile_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

profile_response_schema = ProfileResponseSchema()
profile_update_schema = ProfileUpdateSchema()
change_password_schema = ChangePasswordSchema()


# =====================================================
# Helpers / Constants
# =====================================================

# Maximum allowed decoded image size in bytes (e.g., 2 MB)
MAX_PROFILE_PIC_SIZE_BYTES = 2 * 1024 * 1024

# Restrict to common safe image MIME types
ALLOWED_PROFILE_PIC_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
}


def _validate_profile_picture_data_url(data_url: str) -> str:
    """
    Validate that the given string is a base64-encoded image data URL and
    enforce a maximum decoded size. Returns the original string if valid.

    Raises:
        ValueError: if the data URL is invalid, not an image, or too large.
    """
    if not isinstance(data_url, str):
        raise ValueError("Picture must be a base64-encoded data URL string.")

    # Expect format: data:image/<type>;base64,<base64-data>
    match = re.match(r"^data:(image\/[a-zA-Z0-9.+-]+);base64,", data_url)
    if not match:
        raise ValueError("Picture must be a base64-encoded image data URL.")

    mime_type = match.group(1)
    if mime_type not in ALLOWED_PROFILE_PIC_MIME_TYPES:
        raise ValueError("Unsupported image content type.")

    base64_start = match.end()
    base64_part = data_url[base64_start:]

    try:
        decoded = base64.b64decode(base64_part, validate=True)
    except binascii.Error:
        raise ValueError("Invalid base64 encoding.")

    if len(decoded) > MAX_PROFILE_PIC_SIZE_BYTES:
        raise ValueError("Picture is too large.")

    return data_url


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

        user = db.session.get(User, get_user_id())
        if not user:
            profile_ns.abort(404, "User not found")

        return user, 200

    @profile_ns.doc(security="Bearer")
    @profile_ns.expect(profile_update_model)
    @jwt_required()
    @profile_ns.marshal_with(message_response_model, code=200, description="Profile updated")
    @profile_ns.response(404, "User not found")
    def put(self):
        """Update the authenticated user's profile."""

        user = db.session.get(User, get_user_id())
        if not user:
            profile_ns.abort(404, "User not found")

        data = profile_update_schema.load(request.get_json())

        if "name" in data and data["name"]:
            user.name = data["name"]
        
        if "bio" in data:
            user.bio = data["bio"]

        if "phone" in data:
            user.phone = data["phone"]

        db.session.commit()
        return {"message": "Profile updated successfully"}, 200


# =====================================================
# CHANGE PASSWORD
# =====================================================

change_password_model = profile_ns.model("ChangePassword", {
    "current_password": fields.String(required=True),
    "new_password": fields.String(required=True),
})


@profile_ns.route("/password")
class ChangePasswordAPI(Resource):

    @profile_ns.doc(security="Bearer")
    @profile_ns.expect(change_password_model)
    @jwt_required()
    @profile_ns.marshal_with(message_response_model, code=200)
    @profile_ns.response(400, "Validation error")
    @profile_ns.response(401, "Current password is incorrect")
    def post(self):
        """Change the authenticated user's password."""

        user = db.session.get(User, get_user_id())
        if not user:
            profile_ns.abort(404, "User not found")

        data = change_password_schema.load(request.get_json())

        if not check_password_hash(user.password_hash, data["current_password"]):
            profile_ns.abort(401, "Current password is incorrect")

        user.password_hash = generate_password_hash(data["new_password"])
        db.session.commit()

        return {"message": "Password changed successfully"}, 200


picture_upload_model = profile_ns.model("PictureUpload", {
    "picture": fields.String(required=True, description="Base64 encoded image data URL")
})


@profile_ns.route("/picture")
class ProfilePictureAPI(Resource):

    @profile_ns.doc(security="Bearer")
    @profile_ns.expect(picture_upload_model)
    @jwt_required()
    @profile_ns.marshal_with(message_response_model, code=200, description="Picture uploaded")
    def post(self):
        """Upload a profile picture (base64 string)."""
        user = db.session.get(User, get_user_id())
        if not user:
            profile_ns.abort(404, "User not found")

        data = request.get_json()
        if not data or "picture" not in data:
            profile_ns.abort(400, "Picture data required")

        picture_data_url = data["picture"]
        try:
            validated_picture = _validate_profile_picture_data_url(picture_data_url)
        except ValueError as exc:
            profile_ns.abort(400, str(exc))

        user.profile_picture_url = validated_picture
        db.session.commit()
        return {"message": "Picture uploaded successfully"}, 200

    @profile_ns.doc(security="Bearer")
    @jwt_required()
    @profile_ns.marshal_with(message_response_model, code=200, description="Picture deleted")
    def delete(self):
        """Delete profile picture."""
        user = db.session.get(User, get_user_id())
        if not user:
            profile_ns.abort(404, "User not found")

        user.profile_picture_url = None
        db.session.commit()
        return {"message": "Picture deleted successfully"}, 200


# =====================================================
# PARENT: GET CHILDREN
# =====================================================

child_model = profile_ns.model("Child", {
    "id": fields.Integer,
    "name": fields.String,
    "email": fields.String,
    "class_name": fields.String,
})


@profile_ns.route("/children")
class ParentChildrenAPI(Resource):

    @profile_ns.doc(security="Bearer")
    @jwt_required()
    @profile_ns.marshal_list_with(child_model)
    def get(self):
        """Parent: list children linked to this account."""
        if get_jwt().get("role") != "parent":
            profile_ns.abort(403, "Only parents can access this")

        parent_id = get_user_id()
        children = User.query.filter_by(parent_id=parent_id).all()
        return children, 200
