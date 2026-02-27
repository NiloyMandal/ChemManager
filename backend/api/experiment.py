from flask import request
from flask_restx import Namespace, Resource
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

create_exp_schema = CreateExperimentSchema()
start_schema = StartExperimentSchema()
mix_schema = MixChemicalsSchema()
collection_schema = ExperimentCollectionSchema()


# ---------------- CREATE EXPERIMENT ----------------

@simulation_ns.route("/experiments")
class CreateExperimentAPI(Resource):

    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Unauthorized"}, 403

        data = create_exp_schema.load(request.get_json())

        experiment = Experiment(**data)

        db.session.add(experiment)
        db.session.commit()

        return {"message": "Experiment created", "id": experiment.id}, 201


# ---------------- LIST EXPERIMENTS ----------------

@simulation_ns.route("/experiments/all")
class ListExperimentsAPI(Resource):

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


# ---------------- START EXPERIMENT ----------------

@simulation_ns.route("/experiments/<int:experiment_id>/start")
class StartExperimentAPI(Resource):

    @jwt_required()
    def post(self, experiment_id):

        role = get_jwt().get("role")
        if role not in ["teacher", "student"]:
            return {"message": "Unauthorized"}, 403

        data = start_schema.load(request.get_json())

        experiment = Experiment.query.get(experiment_id)
        if not experiment:
            return {"message": "Experiment not found"}, 404

        attempt = ExperimentAttempt(
            student_id=get_jwt_identity(),
            experiment_id=experiment_id,
            mode=data["mode"],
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

        # Demo mode should not count
        if attempt.mode == "demo":
            score = None

        attempt.score = score
        attempt.max_score = max_score
        attempt.is_submitted = True
        attempt.is_graded = True if score is not None else False
        attempt.submitted_at = datetime.now(timezone.utc)
        attempt.result_summary = "Experiment evaluated."

        # -------------------------------
        # UPDATE PERFORMANCE (LATEST ONLY)
        # -------------------------------

        if score is not None:

            student_id = attempt.student_id

            from models import Performance

            performance = Performance.query.get(student_id)

            if not performance:
                performance = Performance(student_id=student_id)
                db.session.add(performance)

            # Find previous graded attempt of same experiment
            previous_attempt = (
                ExperimentAttempt.query.filter(
                    ExperimentAttempt.student_id == student_id,
                    ExperimentAttempt.experiment_id == attempt.experiment_id,
                    ExperimentAttempt.is_graded == True,
                    ExperimentAttempt.id != attempt.id
                )
                .order_by(ExperimentAttempt.submitted_at.desc())
                .first()
            )

            # Remove previous contribution
            if previous_attempt:
                performance.total_experiment_score -= previous_attempt.score
                performance.total_experiment_max_score -= previous_attempt.max_score

            # Add new contribution
            performance.total_experiment_score += score
            performance.total_experiment_max_score += max_score

            # Recalculate experiment average
            if performance.total_experiment_max_score > 0:
                performance.experiment_average = (
                    performance.total_experiment_score /
                    performance.total_experiment_max_score
                ) * 100
            else:
                performance.experiment_average = 0

            # Recalculate overall
            total_score_all = (
                performance.total_assignment_score +
                performance.total_experiment_score
            )

            total_max_all = (
                performance.total_assignment_max_score +
                performance.total_experiment_max_score
            )

            performance.overall_average = (
                (total_score_all / total_max_all) * 100
                if total_max_all > 0 else 0
            )

        db.session.commit()

        return {"final_score": score}, 200


