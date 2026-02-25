from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from datetime import datetime, timezone

from extensions import db
from models import Chemical, Experiment, ExperimentAttempt


simulation_ns = Namespace("simulation", description="Virtual Lab APIs")


# ---------------- CREATE EXPERIMENT (Tutor Only) ----------------

@simulation_ns.route("/experiments")
class CreateExperimentAPI(Resource):

    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        data = request.get_json()

        experiment = Experiment(
            title=data.get("title"),
            description=data.get("description"),
            difficulty_level=data.get("difficulty_level"),
            simulation_config=data.get("simulation_config")
        )

        db.session.add(experiment)
        db.session.commit()

        return {"message": "Experiment created", "id": experiment.id}, 201



# ---------------- LIST ALL EXPERIMENTS ----------------

@simulation_ns.route("/experiments/all")
class ListExperimentsAPI(Resource):

    @jwt_required()
    def get(self):

        experiments = Experiment.query.all()

        result = []
        for exp in experiments:
            result.append({
                "id": exp.id,
                "title": exp.title,
                "description": exp.description,
                "difficulty_level": exp.difficulty_level
            })

        return {"experiments": result}, 200


# ---------------- START EXPERIMENT (Student or Teacher) ----------------

@simulation_ns.route("/experiments/<int:experiment_id>/start")
class StartExperimentAPI(Resource):

    @jwt_required()
    def post(self, experiment_id):

        role = get_jwt().get("role")

        if role not in ["teacher", "student"]:
            return {"message": "Unauthorized"}, 403

        data = request.get_json()
        mode = data.get("mode")  # demo / practice / exam

        if mode not in ["demo", "practice", "exam"]:
            return {"message": "Invalid mode"}, 400

        experiment = Experiment.query.get(experiment_id)
        if not experiment:
            return {"message": "Experiment not found"}, 404

        attempt = ExperimentAttempt(
            student_id=get_jwt_identity(),
            experiment_id=experiment_id,
            mode=mode,
            actions_log=[]
        )

        db.session.add(attempt)
        db.session.commit()

        return {"attempt_id": attempt.id}, 201



# ---------------- MIX CHEMICALS ----------------

@simulation_ns.route("/attempts/<int:attempt_id>/mix")
class MixChemicalsAPI(Resource):

    @jwt_required()
    def post(self, attempt_id):

        attempt = ExperimentAttempt.query.get(attempt_id)
        if not attempt:
            return {"message": "Attempt not found"}, 404

        if attempt.is_submitted:
            return {"message": "Experiment already submitted"}, 400

        data = request.get_json()
        chemical_ids = data.get("chemical_ids")

        config = attempt.experiment.simulation_config
        reactions = config.get("reactions", [])
        hazards = config.get("hazard_rules", [])

        input_set = set(chemical_ids)

        result = {"message": "No visible reaction"}
        marks = 0
        penalty = 0

        # Check reactions
        for r in reactions:
            if set(r["chemicals"]) == input_set:
                result = r["result"]
                marks = r.get("marks", 0)
                break

        # Check hazards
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



# ---------------- SUBMIT EXPERIMENT ----------------

@simulation_ns.route("/attempts/<int:attempt_id>/submit")
class SubmitExperimentAPI(Resource):

    @jwt_required()
    def post(self, attempt_id):

        attempt = ExperimentAttempt.query.get(attempt_id)
        if not attempt:
            return {"message": "Attempt not found"}, 404

        if attempt.is_submitted:
            return {"message": "Already submitted"}, 400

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
            score = None  # no scoring for demo

        attempt.score = score
        attempt.is_submitted = True
        attempt.submitted_at = datetime.now(timezone.utc)
        attempt.result_summary = "Experiment evaluated."

        db.session.commit()

        return {"final_score": score}, 200
