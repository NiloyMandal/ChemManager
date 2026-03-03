from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db, get_user_id
from models import Model3D
from schemas.model3d_schema import (
    UploadModelSchema,
    ModelSchema,
    ModelCollectionSchema
)

model_ns = Namespace("models", description="3D Visualization APIs")

upload_schema = UploadModelSchema()
model_schema = ModelSchema()
collection_schema = ModelCollectionSchema()


# ---------------------------------------------------
# 1️⃣ Upload 3D Model (Teacher Only)
# ---------------------------------------------------

@model_ns.route("/")
class UploadModelAPI(Resource):

    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        data = upload_schema.load(request.get_json())

        model = Model3D(
            **data,
            uploaded_by=get_user_id()
        )

        db.session.add(model)
        db.session.commit()

        return {"message": "3D model uploaded", "id": model.id}, 201


# ---------------------------------------------------
# 2️⃣ List All Models
# ---------------------------------------------------

@model_ns.route("/all")
class ListModelsAPI(Resource):

    @jwt_required()
    def get(self):

        models = Model3D.query.all()

        result = {"models": models}

        return collection_schema.dump(result), 200


# ---------------------------------------------------
# 3️⃣ Get Single Model
# ---------------------------------------------------

@model_ns.route("/<int:model_id>")
class ModelAPI(Resource):

    @jwt_required()
    def get(self, model_id):

        model = Model3D.query.get(model_id)
        if not model:
            return {"message": "Model not found"}, 404

        return model_schema.dump(model), 200

    @jwt_required()
    def delete(self, model_id):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        model = Model3D.query.get(model_id)
        if not model:
            return {"message": "Model not found"}, 404

        db.session.delete(model)
        db.session.commit()

        return {"message": "Model deleted"}, 200



"""
Important : 3D Visualization Module – Purpose and Responsibility

This module supports the requirement:
"As a tutor, I want to use 3D animated visualizations during lectures 
so that I can clearly explain complex chemical structures and abstract concepts."

Backend Responsibility:
- Stores metadata of 3D molecular models (name, type, description).
- Stores file location (file_url) of uploaded 3D model files (.glb, .gltf, .obj, etc.).
- Enforces role-based access (only teacher can upload/delete models).
- Provides API endpoints to retrieve model data for frontend rendering.

Important:
The backend does NOT generate or render 3D animations.
Rendering, animation, rotation, zoom, and visualization are handled entirely 
by the frontend (e.g., Three.js or other WebGL libraries).

Thus, this module acts as a secure storage and retrieval layer for 
3D structural resources used during lectures.
"""
