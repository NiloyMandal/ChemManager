from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from extensions import db
from models import Model3D
from services.genai_service import generate_3d_molecule
from services.guardrails import check_text_safety
from api._ai_helpers import run_ai_with_abort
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


# =====================================================
# AI Generate 3D Molecule Geometry
# =====================================================

ai_molecule_request_model = model_ns.model("AIMoleculeRequest", {
    "prompt": fields.String(required=True, description="Molecule name or formula to generate")
})


@model_ns.route("/ai-generate")
class AIGenerateModelAPI(Resource):

    @model_ns.doc(security="Bearer")
    @model_ns.expect(ai_molecule_request_model)
    @model_ns.response(400, "Invalid prompt")
    @model_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):
        """Generate 3D molecular geometry (atoms & bonds) from a name or formula."""
        if get_jwt().get("role") not in ("teacher", "student"):
            model_ns.abort(403, "Unauthorized")

        payload = request.get_json(silent=True) or {}
        prompt_text = str(payload.get("prompt") or "").strip()
        if len(prompt_text) < 2 or len(prompt_text) > 120:
            model_ns.abort(400, "Prompt must be between 2 and 120 characters")

        def _generate():
            check_text_safety(prompt_text)
            return generate_3d_molecule(prompt_text)

        return run_ai_with_abort(model_ns, _generate), 200
