from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timezone

from extensions import db
from models import Experiment, ExperimentAttempt
from schemas.experiment_schema import (
    CreateExperimentSchema,
    StartExperimentSchema,
    MixChemicalsSchema,
    ExperimentCollectionSchema
)

simulation_ns = Namespace("simulation", description="Virtual Lab APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

create_experiment_model = simulation_ns.model("CreateExperiment", {
    "title": fields.String(required=True),
    "description": fields.String(required=True),
    "difficulty_level": fields.Integer(required=True, min=1, max=5),
    "simulation_config": fields.Raw(required=True)
})

start_experiment_model = simulation_ns.model("StartExperiment", {
    "mode": fields.String(required=True, enum=["demo", "practice", "exam"])
})

mix_chemicals_model = simulation_ns.model("MixChemicals", {
    "chemical_ids": fields.List(fields.Integer, required=True)
})

experiment_item_model = simulation_ns.model("ExperimentItem", {
    "id": fields.Integer,
    "title": fields.String,
    "description": fields.String,
    "difficulty_level": fields.Integer
})

experiment_collection_model = simulation_ns.model("ExperimentCollection", {
    "experiments": fields.List(fields.Nested(experiment_item_model))
})

attempt_response_model = simulation_ns.model("AttemptResponse", {
    "attempt_id": fields.Integer
})

mix_response_model = simulation_ns.model("MixResponse", {
    "result": fields.Raw,
    "marks_awarded": fields.Integer,
    "penalty": fields.Integer
})

submit_response_model = simulation_ns.model("SubmitResponse", {
    "final_score": fields.Float
})

message_response_model = simulation_ns.model("MessageResponse", {
    "message": fields.String
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_exp_schema = CreateExperimentSchema()
start_schema = StartExperimentSchema()
mix_schema = MixChemicalsSchema()
collection_schema = ExperimentCollectionSchema()


# =====================================================
# CREATE EXPERIMENT
# =====================================================

@simulation_ns.route("/experiments")
class CreateExperimentAPI(Resource):

    @simulation_ns.expect(create_experiment_model)
    @simulation_ns.marshal_with(message_response_model, code=201)
    @simulation_ns.response(403, "Unauthorized")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Unauthorized")

        data = create_exp_schema.load(request.get_json())

        experiment = Experiment(**data)

        db.session.add(experiment)
        db.session.commit()

        return {"message": "Experiment created", "id": experiment.id}, 201


# =====================================================
# LIST EXPERIMENTS
# =====================================================

@simulation_ns.route("/experiments/all")
class ListExperimentsAPI(Resource):

    @simulation_ns.marshal_with(experiment_collection_model)
    @jwt_required()
    def get(self):

        experiments = Experiment.query.all()

        result = {
            "experiments": [
                {
                    "id": exp.id,
                    "title": exp.title,
                    "description": exp.description,
                    "difficulty_level": exp.difficulty_level
                }
                for exp in experiments
            ]
        }

        return collection_schema.dump(result), 200


# =====================================================
# START EXPERIMENT
# =====================================================

@simulation_ns.route("/experiments/<int:experiment_id>/start")
class StartExperimentAPI(Resource):

    @simulation_ns.expect(start_experiment_model)
    @simulation_ns.marshal_with(attempt_response_model, code=201)
    @simulation_ns.response(403, "Unauthorized")
    @simulation_ns.response(404, "Experiment not found")
    @jwt_required()
    def post(self, experiment_id):

        role = get_jwt().get("role")
        if role not in ["teacher", "student"]:
            simulation_ns.abort(403, "Unauthorized")

        data = start_schema.load(request.get_json())

        experiment = db.session.get(Experiment, experiment_id)
        if not experiment:
            simulation_ns.abort(404, "Experiment not found")

        attempt = ExperimentAttempt(
            student_id=int(get_jwt_identity()),
            experiment_id=experiment_id,
            mode=data["mode"],
            actions_log=[]
        )

        db.session.add(attempt)
        db.session.commit()

        return {"attempt_id": attempt.id}, 201


# =====================================================
# MIX CHEMICALS
# =====================================================

@simulation_ns.route("/attempts/<int:attempt_id>/mix")
class MixChemicalsAPI(Resource):

    @simulation_ns.expect(mix_chemicals_model)
    @simulation_ns.marshal_with(mix_response_model)
    @simulation_ns.response(404, "Attempt not found")
    @simulation_ns.response(400, "Experiment already submitted")
    @jwt_required()
    def post(self, attempt_id):

        attempt = db.session.get(ExperimentAttempt, attempt_id)
        if not attempt:
            simulation_ns.abort(404, "Attempt not found")

        if attempt.is_submitted:
            simulation_ns.abort(400, "Experiment already submitted")

        data = mix_schema.load(request.get_json())
        chemical_ids = data["chemical_ids"]

        config = attempt.experiment.simulation_config
        reactions = config.get("reactions", [])
        hazards = config.get("hazard_rules", [])

        input_set = set(chemical_ids)

        result = {"message": "No visible reaction"}
        marks = 0
        penalty = 0

        for r in reactions:
            if set(r["chemicals"]) == input_set:
                result = r["result"]
                marks = r.get("marks", 0)
                break

        for h in hazards:
            if set(h["chemicals"]) == input_set:
                penalty = h.get("penalty", 0)
                result = {"hazard": h["effect"]}
                break

        log_entry = {
            "chemicals": chemical_ids,
            "result": result,
            "marks_awarded": marks,
            "penalty": penalty
        }

        attempt.actions_log.append(log_entry)
        db.session.commit()

        return {
            "result": result,
            "marks_awarded": marks,
            "penalty": penalty
        }, 200


# =====================================================
# SUBMIT EXPERIMENT
# =====================================================

@simulation_ns.route("/attempts/<int:attempt_id>/submit")
class SubmitExperimentAPI(Resource):

    @simulation_ns.marshal_with(submit_response_model)
    @simulation_ns.response(404, "Attempt not found")
    @simulation_ns.response(400, "Already submitted")
    @jwt_required()
    def post(self, attempt_id):

        attempt = db.session.get(ExperimentAttempt, attempt_id)
        if not attempt:
            simulation_ns.abort(404, "Attempt not found")

        if attempt.is_submitted:
            simulation_ns.abort(400, "Already submitted")

        config = attempt.experiment.simulation_config
        max_score = config.get("max_score", 100)
        negative_mark = config.get("negative_mark_per_wrong", 10)

        score = max_score

        for action in attempt.actions_log or []:
            score += action.get("marks_awarded", 0)
            score -= action.get("penalty", 0)

            if action.get("marks_awarded", 0) == 0 and action.get("penalty", 0) == 0:
                score -= negative_mark

        score = max(score, 0)

        if attempt.mode == "demo":
            score = None

        attempt.score = score
        attempt.max_score = max_score
        attempt.is_submitted = True
        attempt.is_graded = True if score is not None else False
        attempt.submitted_at = datetime.now(timezone.utc)
        attempt.result_summary = "Experiment evaluated."

        db.session.commit()

        return {"final_score": score}, 200



