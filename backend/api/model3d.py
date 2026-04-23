from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models import Model3D
from schemas.model3d_schema import (
    UploadModelSchema,
    UpdateModelSchema,
    ModelSchema,
    ModelCollectionSchema
)

model_ns = Namespace("models", description="3D Visualization APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

atom_model = model_ns.model("Atom", {
    "elem": fields.String(description="Element symbol"),
    "pos": fields.List(fields.Float, description="[x, y, z] position")
})

upload_model_model = model_ns.model("UploadModel", {
    "name": fields.String(required=True),
    "molecule_name": fields.String,
    "model_type": fields.String,
    "file_url": fields.String,
    "description": fields.String,
    "formula": fields.String,
    "atoms_data": fields.List(fields.Nested(atom_model), description="Atom geometry data"),
    "bonds_data": fields.List(fields.List(fields.Integer), description="Bond index pairs")
})

model_model = model_ns.model("Model3D", {
    "id": fields.Integer,
    "name": fields.String,
    "molecule_name": fields.String,
    "model_type": fields.String,
    "file_url": fields.String,
    "description": fields.String,
    "formula": fields.String,
    "atoms_data": fields.Raw(description="Atom geometry data"),
    "bonds_data": fields.Raw(description="Bond index pairs")
})

model_collection_model = model_ns.model("ModelCollectionResponse", {
    "models": fields.List(fields.Nested(model_model))
})

upload_response_model = model_ns.model("UploadResponse", {
    "message": fields.String,
    "id": fields.Integer
})

message_response_model = model_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

upload_schema = UploadModelSchema()
update_schema = UpdateModelSchema()
model_schema = ModelSchema()
collection_schema = ModelCollectionSchema()

# =====================================================
# Upload 3D Model (Teacher Only)
# =====================================================

@model_ns.route("")
class UploadModelAPI(Resource):

    @model_ns.expect(upload_model_model)
    @model_ns.marshal_with(upload_response_model, code=201)
    @model_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            model_ns.abort(403, "Unauthorized")

        data = upload_schema.load(request.get_json())

        model = Model3D(
            **data,
            uploaded_by=int(get_jwt_identity())
        )

        db.session.add(model)
        db.session.commit()

        return {"message": "3D model uploaded", "id": model.id}, 201


# =====================================================
# List All Models
# =====================================================

@model_ns.route("/all")
class ListModelsAPI(Resource):

    @model_ns.marshal_with(model_collection_model)
    @jwt_required()
    def get(self):

        models = Model3D.query.all()

        result = {"models": models}

        return result, 200


# =====================================================
# Get / Delete Single Model
# =====================================================

@model_ns.route("/<int:model_id>")
class ModelAPI(Resource):

    @model_ns.marshal_with(model_model)
    @model_ns.response(404, "Model not found")
    @jwt_required()
    def get(self, model_id):

        model = db.session.get(Model3D, model_id)
        if not model:
            model_ns.abort(404, "Model not found")

        return model, 200

    @model_ns.expect(upload_model_model)
    @model_ns.marshal_with(message_response_model)
    @model_ns.response(403, "Unauthorized")
    @model_ns.response(404, "Model not found")
    @jwt_required()
    def put(self, model_id):

        if get_jwt().get("role") != "teacher":
            model_ns.abort(403, "Unauthorized")

        model = db.session.get(Model3D, model_id)
        if not model:
            model_ns.abort(404, "Model not found")

        data = update_schema.load(request.get_json() or {})
        for key, value in data.items():
            setattr(model, key, value)

        db.session.commit()

        return {"message": "Model updated"}, 200


    @model_ns.marshal_with(message_response_model)
    @model_ns.response(403, "Unauthorized")
    @model_ns.response(404, "Model not found")
    @jwt_required()
    def delete(self, model_id):

        if get_jwt().get("role") != "teacher":
            model_ns.abort(403, "Unauthorized")

        model = db.session.get(Model3D, model_id)
        if not model:
            model_ns.abort(404, "Model not found")

        db.session.delete(model)
        db.session.commit()

        return {"message": "Model deleted"}, 200
