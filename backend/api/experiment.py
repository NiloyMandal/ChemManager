from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from datetime import datetime, timezone
from sqlalchemy import func
from sqlalchemy.orm.attributes import flag_modified

from extensions import db
from models import Experiment, ExperimentAttempt, Chemical, Reaction, Performance
from schemas.experiment_schema import (
    CreateExperimentSchema,
    StartExperimentSchema,
    MixChemicalsSchema,
    ExperimentCollectionSchema,
    CreateChemicalSchema,
    UpdateChemicalSchema,
    CreateReactionSchema,
    UpdateReactionSchema,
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
    "final_score": fields.Float,
    "max_score": fields.Float,
})

message_response_model = simulation_ns.model("MessageResponse", {
    "message": fields.String
})

create_experiment_response_model = simulation_ns.model("CreateExperimentResponse", {
    "message": fields.String,
    "id": fields.Integer,
})

# RESTX models for Chemicals & Reactions
chemical_response_model = simulation_ns.model("ChemicalResponse", {
    "id": fields.Integer,
    "slug": fields.String,
    "name": fields.String,
    "chemical_type": fields.String,
    "color": fields.String,
    "hex_color": fields.String,
    "formula": fields.String,
    "state": fields.String,
    "ph_value": fields.Float,
})

chemical_list_model = simulation_ns.model("ChemicalList", {
    "chemicals": fields.List(fields.Nested(chemical_response_model))
})

reaction_response_model = simulation_ns.model("ReactionResponse", {
    "id": fields.Integer,
    "reactant_slugs": fields.String,
    "equation": fields.String,
    "description": fields.String,
    "result_color": fields.String,
    "result_hex": fields.String,
    "bubbles": fields.Boolean,
    "precipitate": fields.String,
    "heat": fields.Integer,
    "ph_change": fields.Float,
    "consumes_solids": fields.Boolean,
    "safety_warning": fields.String,
})

reaction_list_model = simulation_ns.model("ReactionList", {
    "reactions": fields.List(fields.Nested(reaction_response_model))
})

# =====================================================
# Marshmallow Schemas
# =====================================================

create_exp_schema = CreateExperimentSchema()
start_schema = StartExperimentSchema()
mix_schema = MixChemicalsSchema()
collection_schema = ExperimentCollectionSchema()
create_chemical_schema = CreateChemicalSchema()
update_chemical_schema = UpdateChemicalSchema()
create_reaction_schema = CreateReactionSchema()
update_reaction_schema = UpdateReactionSchema()


# =====================================================
# CREATE EXPERIMENT
# =====================================================

@simulation_ns.route("/experiments")
class CreateExperimentAPI(Resource):

    @simulation_ns.expect(create_experiment_model)
    @simulation_ns.marshal_with(create_experiment_response_model, code=201)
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

        return result, 200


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

        if attempt.student_id != int(get_jwt_identity()):
            simulation_ns.abort(403, "Unauthorized")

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

        attempt.actions_log = (attempt.actions_log or []) + [log_entry]
        flag_modified(attempt, "actions_log")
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

        if attempt.student_id != int(get_jwt_identity()):
            simulation_ns.abort(403, "Unauthorized")

        if attempt.is_submitted:
            simulation_ns.abort(400, "Already submitted")

        config = attempt.experiment.simulation_config
        max_score = config.get("max_score", 100)
        negative_mark = config.get("negative_mark_per_wrong", 10)

        score = 0

        for action in attempt.actions_log or []:
            marks = action.get("marks_awarded", 0)
            penalty = action.get("penalty", 0)
            score += marks
            score -= penalty

            if marks == 0 and penalty == 0:
                score -= negative_mark

        score = max(score, 0)
        score = min(score, max_score)

        if attempt.mode == "demo":
            score = None

        attempt.score = score
        attempt.max_score = max_score
        attempt.is_submitted = True
        attempt.is_graded = True if score is not None else False
        attempt.submitted_at = datetime.now(timezone.utc)
        attempt.graded_at = datetime.now(timezone.utc) if score is not None else None
        attempt.result_summary = "Experiment evaluated."

        if score is not None:
            student_id = attempt.student_id

            latest_subq = (
                db.session.query(
                    ExperimentAttempt.experiment_id,
                    func.max(ExperimentAttempt.id).label("latest_id"),
                )
                .filter(
                    ExperimentAttempt.student_id == student_id,
                    ExperimentAttempt.is_graded == True,
                    ExperimentAttempt.score.isnot(None),
                    ExperimentAttempt.max_score.isnot(None),
                )
                .group_by(ExperimentAttempt.experiment_id)
                .subquery()
            )

            latest_attempts = (
                db.session.query(ExperimentAttempt)
                .join(latest_subq, ExperimentAttempt.id == latest_subq.c.latest_id)
                .all()
            )

            perf = db.session.get(Performance, student_id)
            if not perf:
                perf = Performance(
                    student_id=student_id,
                    total_assignment_score=0,
                    total_assignment_max_score=0,
                    assignment_average=0,
                    total_experiment_score=0,
                    total_experiment_max_score=0,
                    experiment_average=0,
                    overall_average=0,
                )
                db.session.add(perf)

            perf.total_experiment_score = sum(a.score for a in latest_attempts)
            perf.total_experiment_max_score = sum(a.max_score for a in latest_attempts)
            perf.experiment_average = (
                (perf.total_experiment_score / perf.total_experiment_max_score) * 100
                if perf.total_experiment_max_score > 0 else 0
            )

            total_all = perf.total_assignment_score + perf.total_experiment_score
            max_all = perf.total_assignment_max_score + perf.total_experiment_max_score
            perf.overall_average = (total_all / max_all * 100) if max_all > 0 else 0

        db.session.commit()

        return {"final_score": score, "max_score": max_score if score is not None else None}, 200


# =====================================================
# MY ATTEMPTS (Student history)
# =====================================================

my_attempts_item_model = simulation_ns.model("MyAttemptItem", {
    "id": fields.Integer,
    "experiment_id": fields.Integer,
    "experiment_title": fields.String,
    "mode": fields.String,
    "score": fields.Float,
    "max_score": fields.Float,
    "is_graded": fields.Boolean,
    "submitted_at": fields.String,
})

my_attempts_model = simulation_ns.model("MyAttempts", {
    "attempts": fields.List(fields.Nested(my_attempts_item_model))
})


@simulation_ns.route("/my-attempts")
class MyAttemptsAPI(Resource):

    @simulation_ns.marshal_with(my_attempts_model)
    @jwt_required()
    def get(self):
        student_id = int(get_jwt_identity())
        attempts = (
            ExperimentAttempt.query
            .filter_by(student_id=student_id, is_submitted=True)
            .order_by(ExperimentAttempt.submitted_at.desc())
            .all()
        )
        return {
            "attempts": [
                {
                    "id": a.id,
                    "experiment_id": a.experiment_id,
                    "experiment_title": a.experiment.title,
                    "mode": a.mode,
                    "score": a.score,
                    "max_score": a.max_score,
                    "is_graded": a.is_graded,
                    "submitted_at": a.submitted_at.isoformat() if a.submitted_at else None,
                }
                for a in attempts
            ]
        }, 200


# =====================================================
# CHEMICAL CRUD
# =====================================================

@simulation_ns.route("/chemicals/all")
class ListChemicalsAPI(Resource):

    @simulation_ns.marshal_with(chemical_list_model)
    @jwt_required()
    def get(self):
        chemicals = Chemical.query.order_by(Chemical.name).all()
        return {
            "chemicals": [
                {
                    "id": c.id,
                    "slug": c.slug,
                    "name": c.name,
                    "chemical_type": c.chemical_type,
                    "color": c.color,
                    "hex_color": c.hex_color,
                    "formula": c.formula,
                    "state": c.state,
                    "ph_value": c.ph_value,
                }
                for c in chemicals
            ]
        }, 200


@simulation_ns.route("/chemicals")
class CreateChemicalAPI(Resource):

    @simulation_ns.marshal_with(message_response_model, code=201)
    @jwt_required()
    def post(self):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        data = create_chemical_schema.load(request.get_json())

        if Chemical.query.filter_by(slug=data["slug"]).first():
            simulation_ns.abort(400, "Chemical with this slug already exists")

        chemical = Chemical(**data)
        db.session.add(chemical)
        db.session.commit()

        return {"message": "Chemical created"}, 201


@simulation_ns.route("/chemicals/<int:chemical_id>")
class DeleteChemicalAPI(Resource):

    @simulation_ns.marshal_with(chemical_response_model)
    @jwt_required()
    def get(self, chemical_id):
        chemical = db.session.get(Chemical, chemical_id)
        if not chemical:
            simulation_ns.abort(404, "Chemical not found")

        return {
            "id": chemical.id,
            "slug": chemical.slug,
            "name": chemical.name,
            "chemical_type": chemical.chemical_type,
            "color": chemical.color,
            "hex_color": chemical.hex_color,
            "formula": chemical.formula,
            "state": chemical.state,
            "ph_value": chemical.ph_value,
        }, 200

    @simulation_ns.marshal_with(message_response_model)
    @jwt_required()
    def put(self, chemical_id):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        chemical = db.session.get(Chemical, chemical_id)
        if not chemical:
            simulation_ns.abort(404, "Chemical not found")

        payload = request.get_json() or {}
        if "slug" in payload:
            simulation_ns.abort(400, "Slug cannot be updated")

        data = update_chemical_schema.load(payload)
        for key, value in data.items():
            setattr(chemical, key, value)

        db.session.commit()
        return {"message": "Chemical updated"}, 200

    @simulation_ns.marshal_with(message_response_model)
    @jwt_required()
    def delete(self, chemical_id):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        chemical = db.session.get(Chemical, chemical_id)
        if not chemical:
            simulation_ns.abort(404, "Chemical not found")

        db.session.delete(chemical)
        db.session.commit()

        return {"message": "Chemical deleted"}, 200


# =====================================================
# REACTION CRUD
# =====================================================

@simulation_ns.route("/reactions/all")
class ListReactionsAPI(Resource):

    @simulation_ns.marshal_with(reaction_list_model)
    @jwt_required()
    def get(self):
        reactions = Reaction.query.order_by(Reaction.reactant_slugs).all()
        return {
            "reactions": [
                {
                    "id": r.id,
                    "reactant_slugs": r.reactant_slugs,
                    "equation": r.equation,
                    "description": r.description,
                    "result_color": r.result_color,
                    "result_hex": r.result_hex,
                    "bubbles": r.bubbles,
                    "precipitate": r.precipitate,
                    "heat": r.heat,
                    "ph_change": r.ph_change,
                    "consumes_solids": r.consumes_solids,
                    "safety_warning": r.safety_warning,
                }
                for r in reactions
            ]
        }, 200


@simulation_ns.route("/reactions")
class CreateReactionAPI(Resource):

    @simulation_ns.marshal_with(message_response_model, code=201)
    @jwt_required()
    def post(self):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        data = create_reaction_schema.load(request.get_json())

        # Sort and join slugs to create the key
        slugs = sorted(data.pop("reactant_slugs"))
        key = "+".join(slugs)

        if Reaction.query.filter_by(reactant_slugs=key).first():
            simulation_ns.abort(400, "Reaction with these reactants already exists")

        reaction = Reaction(reactant_slugs=key, **data)
        db.session.add(reaction)
        db.session.commit()

        return {"message": "Reaction created"}, 201


@simulation_ns.route("/reactions/<int:reaction_id>")
class DeleteReactionAPI(Resource):

    @simulation_ns.marshal_with(reaction_response_model)
    @jwt_required()
    def get(self, reaction_id):
        reaction = db.session.get(Reaction, reaction_id)
        if not reaction:
            simulation_ns.abort(404, "Reaction not found")

        return {
            "id": reaction.id,
            "reactant_slugs": reaction.reactant_slugs,
            "equation": reaction.equation,
            "description": reaction.description,
            "result_color": reaction.result_color,
            "result_hex": reaction.result_hex,
            "bubbles": reaction.bubbles,
            "precipitate": reaction.precipitate,
            "heat": reaction.heat,
            "ph_change": reaction.ph_change,
            "consumes_solids": reaction.consumes_solids,
            "safety_warning": reaction.safety_warning,
        }, 200

    @simulation_ns.marshal_with(message_response_model)
    @jwt_required()
    def put(self, reaction_id):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        reaction = db.session.get(Reaction, reaction_id)
        if not reaction:
            simulation_ns.abort(404, "Reaction not found")

        payload = request.get_json() or {}
        if "reactant_slugs" in payload:
            simulation_ns.abort(400, "Reactant slugs cannot be updated")

        data = update_reaction_schema.load(payload)
        for key, value in data.items():
            setattr(reaction, key, value)

        db.session.commit()
        return {"message": "Reaction updated"}, 200

    @simulation_ns.marshal_with(message_response_model)
    @jwt_required()
    def delete(self, reaction_id):
        if get_jwt().get("role") != "teacher":
            simulation_ns.abort(403, "Only teacher allowed")

        reaction = db.session.get(Reaction, reaction_id)
        if not reaction:
            simulation_ns.abort(404, "Reaction not found")

        db.session.delete(reaction)
        db.session.commit()

        return {"message": "Reaction deleted"}, 200



