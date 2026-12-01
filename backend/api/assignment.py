from flask import request
from flask_restx import Namespace, Resource, fields
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from werkzeug.exceptions import HTTPException
from marshmallow import ValidationError
from services.genai_service import (
    GeminiRateLimitError,
    GenAIAuthenticationError,
    explain_quiz_mistake,
    generate_assignment_content,
)
from services.guardrails import GuardrailError, check_content_safety, check_text_safety, check_topic_domain, validate_question_output
from api._ai_helpers import run_ai_with_abort

import logging
import traceback

from extensions import db
from models import Assignment, Question, AnswerOption, AssignmentAttempt, Performance
from models.user import User
from sqlalchemy import func
from sqlalchemy.orm import selectinload
from utils.datetime_utils import ensure_utc, to_ist_iso
from celery_app.celery_tasks import send_assignment_notification_email
from schemas.assignment_schema import (
    AssignmentCreateSchema,
    AssignmentResponseSchema,
    QuestionCreateSchema,
    OptionCreateSchema,
    AssignmentUpdateSchema,
    QuestionUpdateSchema,
    OptionUpdateSchema,
    AIGenerateAssignmentSchema,
    AIPublishAssignmentSchema,
    ImportQuestionsSchema,
)

assignment_ns = Namespace("assignments", description="Assignment APIs")

# =====================================================
# RESTX MODELS (FOR SWAGGER DOCUMENTATION ONLY)
# =====================================================

assignment_create_model = assignment_ns.model("AssignmentCreate", {
    "title": fields.String(required=True),
    "level": fields.Integer(required=True, min=1, max=5),
    "deadline": fields.DateTime(required=False),
    "allow_multiple_attempts": fields.Boolean(required=False),
    "class_id": fields.Integer(required=False)
})

assignment_response_model = assignment_ns.model("AssignmentResponse", {
    "id": fields.Integer,
    "title": fields.String,
    "level": fields.Integer,
    "deadline": fields.DateTime,
    "allow_multiple_attempts": fields.Boolean,
    "class_id": fields.Integer,
    "class_name": fields.String,
    "created_at": fields.DateTime,
    "attempted": fields.Boolean(default=False),
})

question_create_model = assignment_ns.model("QuestionCreate", {
    "text": fields.String(required=True),
    "marks": fields.Float(required=False),
    "negative_marks": fields.Float(required=False)
})

option_create_model = assignment_ns.model("OptionCreate", {
    "option_text": fields.String(required=True),
    "is_correct": fields.Boolean(required=True)
})

submit_assignment_model = assignment_ns.model("SubmitAssignment", {
    "assignment_id": fields.Integer(required=True),
    "answers": fields.List(fields.Raw, required=True)
})

submit_response_model = assignment_ns.model("SubmitResponse", {
    "score": fields.Float,
    "max_score": fields.Float,
    "percentage": fields.Float
})

option_response_model = assignment_ns.model("OptionResponse", {
    "id": fields.Integer,
    "option_text": fields.String,
})

question_response_model = assignment_ns.model("QuestionResponse", {
    "id": fields.Integer,
    "text": fields.String,
    "options": fields.List(fields.Nested(option_response_model)),
})

assignment_detail_model = assignment_ns.model("AssignmentDetail", {
    "id": fields.Integer,
    "title": fields.String,
    "level": fields.Integer,
    "deadline": fields.DateTime,
    "allow_multiple_attempts": fields.Boolean,
    "questions": fields.List(fields.Nested(question_response_model)),
    "has_attempted": fields.Boolean(default=False),
    "previous_score": fields.Float,
    "previous_max_score": fields.Float,
    "previous_percentage": fields.Float,
})

attempt_detail_model = assignment_ns.model("AttemptDetail", {
    "id": fields.Integer,
    "student_id": fields.Integer,
    "student_name": fields.String,
    "student_email": fields.String,
    "attempt_number": fields.Integer,
    "score": fields.Float,
    "max_score": fields.Float,
    "percentage": fields.Float,
    "attempted_at": fields.DateTime,
})

attempts_list_model = assignment_ns.model("AttemptsList", {
    "attempts": fields.List(fields.Nested(attempt_detail_model)),
})

performance_summary_model = assignment_ns.model("PerformanceSummary", {
    "total_score": fields.Float,
    "total_attempts": fields.Integer,
})

check_answer_model = assignment_ns.model("CheckAnswer", {
    "correct": fields.Boolean,
    "score": fields.Float
})

generate_assignment_model = assignment_ns.model("GenerateAssignment", {
    "title": fields.String(required=True),
    "topic": fields.String(required=True),
    "description": fields.String(required=False),
    "reference_links": fields.List(fields.String, required=False),
    "difficulty": fields.Integer(required=True),
    "num_questions": fields.Integer(required=True),
})

publish_ai_model = assignment_ns.model("PublishAIAssignment", {
    "title": fields.String(required=True),
    "level": fields.Integer(required=True),
    "deadline": fields.DateTime(required=False),
    "class_id": fields.Integer(required=False),
    "questions": fields.List(fields.Raw, required=True)
})

bank_option_model = assignment_ns.model("BankOption", {
    "id": fields.Integer,
    "option_text": fields.String,
    "is_correct": fields.Boolean,
})
bank_question_model = assignment_ns.model("BankQuestion", {
    "id": fields.Integer,
    "text": fields.String,
    "marks": fields.Float,
    "negative_marks": fields.Float,
    "assignment_id": fields.Integer,
    "assignment_title": fields.String,
    "options": fields.List(fields.Nested(bank_option_model)),
})
import_questions_model = assignment_ns.model("ImportQuestions", {
    "question_ids": fields.List(fields.Integer, required=True),
})
import_option_resp = assignment_ns.model("ImportOptionResp", {
    "id": fields.Integer,
    "option_text": fields.String,
    "is_correct": fields.Boolean,
})
import_question_resp = assignment_ns.model("ImportQuestionResp", {
    "id": fields.Integer,
    "text": fields.String,
    "marks": fields.Float,
    "negative_marks": fields.Float,
    "options": fields.List(fields.Nested(import_option_resp)),
})
import_response_model = assignment_ns.model("ImportResponse", {
    "imported": fields.Integer,
    "questions": fields.List(fields.Nested(import_question_resp)),
})

# =====================================================
# Marshmallow Schemas (Validation)
# =====================================================

assignment_create_schema = AssignmentCreateSchema()
assignment_response_schema = AssignmentResponseSchema()
assignment_update_schema = AssignmentUpdateSchema()
question_create_schema = QuestionCreateSchema()
question_update_schema = QuestionUpdateSchema()
option_create_schema = OptionCreateSchema()
option_update_schema = OptionUpdateSchema()
ai_generate_schema = AIGenerateAssignmentSchema()
ai_publish_schema = AIPublishAssignmentSchema()
import_questions_schema = ImportQuestionsSchema()


# =====================================================
#  Tutor Create Assignment
# =====================================================

@assignment_ns.route("")
class CreateAssignmentAPI(Resource):

    @assignment_ns.expect(assignment_create_model)
    @assignment_ns.marshal_with(assignment_response_model, code=201)
    @assignment_ns.response(403, "Only tutor allowed")
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        payload = request.get_json() or {}
        if "deadline" in payload and payload["deadline"] is None:
            payload["deadline"] = None

        data = assignment_create_schema.load(payload)

        assignment = Assignment(
            title=data["title"],
            level=data["level"],
            deadline=ensure_utc(data.get("deadline")),
            allow_multiple_attempts=data.get("allow_multiple_attempts", False),
            class_id=data.get("class_id"),
            created_by=int(get_jwt_identity())
        )

        db.session.add(assignment)
        db.session.commit()

        try:
            send_assignment_notification_email.delay(assignment.id)
        except Exception:
            pass
        return assignment, 201


# =====================================================
#   Get Assignments By Level
# =====================================================

@assignment_ns.route("/level/<int:level>")
class AssignmentsByLevelAPI(Resource):

    @assignment_ns.marshal_with(assignment_response_model, as_list=True)
    @assignment_ns.response(400, "Invalid level")
    @jwt_required()
    def get(self, level):

        if level not in [1, 2, 3, 4, 5]:
            assignment_ns.abort(400, "Invalid level")

        query = Assignment.query.filter_by(level=level)
        
        # If student, only show assignments for their class
        if get_jwt().get("role") == "student":
            student_id = int(get_jwt_identity())
            student = db.session.get(User, student_id)
            if student and student.class_id:
                query = query.filter(
                    (Assignment.class_id == student.class_id) |
                    (Assignment.class_id.is_(None))
                )
            else:
                # If student not in a class, only show general assignments
                query = query.filter(Assignment.class_id.is_(None))

        assignments = query.all()

        # For students, annotate each assignment with attempt status
        if get_jwt().get("role") == "student":
            student_id = int(get_jwt_identity())
            assignment_ids = [a.id for a in assignments]
            attempts = AssignmentAttempt.query.filter(
                AssignmentAttempt.student_id == student_id,
                AssignmentAttempt.assignment_id.in_(assignment_ids)
            ).all()
            attempted_set = {a.assignment_id for a in attempts}

            results = []
            for a in assignments:
                results.append({
                    "id": a.id,
                    "title": a.title,
                    "level": a.level,
                    "deadline": ensure_utc(a.deadline).isoformat() if a.deadline else None,
                    "allow_multiple_attempts": a.allow_multiple_attempts,
                    "class_id": a.class_id,
                    "class_name": a.coaching_class.class_name if a.coaching_class else None,
                    "created_at": ensure_utc(a.created_at).isoformat() if a.created_at else None,
                    "attempted": a.id in attempted_set,
                })
            return results, 200

        return assignments, 200


# =====================================================
#   Get Assignment With Questions
# =====================================================

@assignment_ns.route("/<int:assignment_id>")
class GetAssignmentAPI(Resource):

    @assignment_ns.response(200, "Success", assignment_detail_model)
    @assignment_ns.response(404, "Assignment not found")
    @jwt_required()
    def get(self, assignment_id):

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        # Check student can access this assignment
        role = get_jwt().get("role")
        if role == "student":
            student_id = int(get_jwt_identity())
            student = db.session.get(User, student_id)
            if assignment.class_id and student and student.class_id != assignment.class_id:
                assignment_ns.abort(403, "Assignment not accessible")

        questions_data = []
        for q in assignment.questions:
            questions_data.append({
                "id": q.id,
                "text": q.text,
                "options": [
                    {
                        "id": o.id,
                        "option_text": o.option_text
                    } for o in q.options
                ]
            })

        result = {
            "id": assignment.id,
            "title": assignment.title,
            "level": assignment.level,
            "deadline": ensure_utc(assignment.deadline).isoformat() if assignment.deadline else None,
            "allow_multiple_attempts": assignment.allow_multiple_attempts,
            "questions": questions_data
        }

        # For students, include attempt history
        if role == "student":
            student_id = int(get_jwt_identity())
            latest = AssignmentAttempt.query.filter_by(
                student_id=student_id,
                assignment_id=assignment.id
            ).order_by(AssignmentAttempt.attempt_number.desc()).first()
            result["has_attempted"] = latest is not None
            if latest:
                result["previous_score"] = latest.score
                result["previous_max_score"] = latest.max_score
                result["previous_percentage"] = latest.percentage

        return result, 200

    @assignment_ns.response(200, "Assignment updated")
    @assignment_ns.response(404, "Assignment not found")
    @jwt_required()
    def put(self, assignment_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        data = assignment_update_schema.load(request.get_json())
        if not data:
            assignment_ns.abort(400, "No fields to update")

        for key, value in data.items():
            setattr(assignment, key, value)

        db.session.commit()
        return {"message": "Assignment updated"}, 200

    @assignment_ns.response(200, "Assignment deleted")
    @assignment_ns.response(404, "Assignment not found")
    @jwt_required()
    def delete(self, assignment_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        db.session.delete(assignment)
        db.session.commit()
        return {"message": "Assignment deleted"}, 200


# =====================================================
#   Tutor Add Question
# =====================================================

@assignment_ns.route("/<int:assignment_id>/question")
class AddQuestionAPI(Resource):

    @assignment_ns.expect(question_create_model)
    @assignment_ns.response(201, "Question added")
    @assignment_ns.response(404, "Assignment not found")
    @jwt_required()
    def post(self, assignment_id):

        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        data = question_create_schema.load(request.get_json())

        question = Question(
            text=data["text"],
            marks=data.get("marks", 1.0),
            negative_marks=data.get("negative_marks", 0.0),
            assignment_id=assignment_id
        )

        db.session.add(question)
        db.session.commit()

        return {"message": "Question added"}, 201


# =====================================================
#   Tutor Add Option
# =====================================================

@assignment_ns.route("/question/<int:question_id>/option")
class AddOptionAPI(Resource):

    @assignment_ns.expect(option_create_model)
    @assignment_ns.response(201, "Option added")
    @assignment_ns.response(404, "Question not found")
    @jwt_required()
    def post(self, question_id):

        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        question = db.session.get(Question, question_id)
        if not question:
            assignment_ns.abort(404, "Question not found")

        data = option_create_schema.load(request.get_json())

        option = AnswerOption(
            option_text=data["option_text"],
            is_correct=data["is_correct"],
            question_id=question_id
        )

        db.session.add(option)
        db.session.commit()

        return {"message": "Option added"}, 201


# =====================================================
#   Tutor View Assignment Attempts
# =====================================================

@assignment_ns.route("/<int:assignment_id>/attempts")
class AssignmentAttemptsAPI(Resource):

    @assignment_ns.response(200, "Success", attempts_list_model)
    @jwt_required()
    def get(self, assignment_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        attempts = AssignmentAttempt.query.options(
            selectinload(AssignmentAttempt.student)
        ).filter_by(
            assignment_id=assignment_id
        ).order_by(AssignmentAttempt.attempted_at.desc()).all()

        results = []
        for a in attempts:
            results.append({
                "id": a.id,
                "student_id": a.student_id,
                "student_name": a.student.name if a.student else "Unknown",
                "student_email": a.student.email if a.student else "",
                "attempt_number": a.attempt_number,
                "score": a.score,
                "max_score": a.max_score,
                "percentage": a.percentage,
                "attempted_at": ensure_utc(a.attempted_at).isoformat() if a.attempted_at else None,
            })

        return {"attempts": results}, 200


# =====================================================
#   Student Assignment Performance
# =====================================================

@assignment_ns.route("/performance")
class AssignmentPerformanceAPI(Resource):

    @assignment_ns.response(200, "Success", performance_summary_model)
    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "student":
            assignment_ns.abort(403, "Only students allowed")

        student_id = int(get_jwt_identity())
        attempts = AssignmentAttempt.query.filter_by(student_id=student_id).all()

        total_score = sum(a.score for a in attempts if a.score is not None)
        total_attempts = len(attempts)

        return {
            "total_score": total_score,
            "total_attempts": total_attempts,
        }, 200


# =====================================================
#   Student Check Single Answer (per-question, used by quiz UI)
# =====================================================

@assignment_ns.route("/attempt")
class AttemptQuestionAPI(Resource):

    @assignment_ns.response(200, "Success", check_answer_model)
    @jwt_required()
    def post(self):
        if get_jwt().get("role") != "student":
            assignment_ns.abort(403, "Only students allowed")

        data = request.get_json()
        question_id = data.get("question_id")
        selected_option_id = data.get("selected_option_id")

        question = db.session.get(Question, question_id)
        if not question:
            assignment_ns.abort(404, "Question not found")

        # Verify the question's assignment is accessible to this student
        student_id = int(get_jwt_identity())
        student = db.session.get(User, student_id)
        assignment = db.session.get(Assignment, question.assignment_id)
        if assignment and assignment.class_id and student and student.class_id != assignment.class_id:
            assignment_ns.abort(403, "Question not accessible")

        option = db.session.get(AnswerOption, selected_option_id)
        if not option or option.question_id != question.id:
            assignment_ns.abort(400, "Invalid option")

        correct = option.is_correct
        score = question.marks if correct else 0

        return {"correct": correct, "score": score}, 200


# =====================================================
#   Student Submit Assignment
# =====================================================

@assignment_ns.route("/submit")
class SubmitAssignmentAPI(Resource):

    @assignment_ns.marshal_with(submit_response_model)
    @assignment_ns.response(403, "Only students allowed")
    @assignment_ns.response(404, "Assignment not found")
    @jwt_required()
    def post(self):
        try:
            if get_jwt().get("role") != "student":
                assignment_ns.abort(403, "Only students allowed")

            data = request.get_json()

            assignment_id = data.get("assignment_id")
            answers = data.get("answers", [])

            assignment = db.session.get(Assignment, assignment_id)
            if not assignment:
                assignment_ns.abort(404, "Assignment not found")

            student_id = int(get_jwt_identity())

            previous_attempt = AssignmentAttempt.query.filter_by(
                student_id=student_id,
                assignment_id=assignment_id
            ).order_by(AssignmentAttempt.attempt_number.desc()).first()

            if previous_attempt and not assignment.allow_multiple_attempts:
                assignment_ns.abort(400, "You have already attempted this assignment")

            total_score = 0
            total_max_score = 0

            for ans in answers:
                question = db.session.get(Question, ans.get("question_id"))
                option = db.session.get(AnswerOption, ans.get("selected_option_id"))

                if not question or not option:
                    continue

                if option.question_id != question.id:
                    continue

                total_max_score += question.marks

                if option.is_correct:
                    total_score += question.marks
                else:
                    total_score -= question.negative_marks

            if total_score < 0:
                total_score = 0

            percentage = (
                (total_score / total_max_score) * 100
                if total_max_score > 0 else 0
            )

            attempt_number = (
                previous_attempt.attempt_number + 1
                if previous_attempt else 1
            )

            new_attempt = AssignmentAttempt(
                student_id=student_id,
                assignment_id=assignment_id,
                attempt_number=attempt_number,
                score=total_score,
                max_score=total_max_score,
                percentage=percentage
            )

            db.session.add(new_attempt)

            performance = db.session.get(Performance, student_id)

            if not performance:
                performance = Performance(
                    student_id=student_id,
                    total_assignment_score=0,
                    total_assignment_max_score=0,
                    assignment_average=0,
                    total_experiment_score=0,
                    total_experiment_max_score=0,
                    experiment_average=0,
                    overall_average=0,
                )
                db.session.add(performance)

            latest_attempt_subquery = db.session.query(
                AssignmentAttempt.assignment_id,
                func.max(AssignmentAttempt.attempt_number).label("latest_attempt_number")
            ).filter(
                AssignmentAttempt.student_id == student_id,
                AssignmentAttempt.score.isnot(None),
                AssignmentAttempt.max_score.isnot(None)
            ).group_by(AssignmentAttempt.assignment_id).subquery()

            latest_attempts = db.session.query(AssignmentAttempt).join(
                latest_attempt_subquery,
                (AssignmentAttempt.assignment_id == latest_attempt_subquery.c.assignment_id)
                & (AssignmentAttempt.attempt_number == latest_attempt_subquery.c.latest_attempt_number)
            ).filter(
                AssignmentAttempt.student_id == student_id,
                AssignmentAttempt.score.isnot(None),
                AssignmentAttempt.max_score.isnot(None)
            ).all()

            performance.total_assignment_score = sum(a.score for a in latest_attempts)
            performance.total_assignment_max_score = sum(a.max_score for a in latest_attempts)

            if performance.total_assignment_max_score > 0:
                performance.assignment_average = (
                    performance.total_assignment_score /
                    performance.total_assignment_max_score
                ) * 100
            else:
                performance.assignment_average = 0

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

            return {
                "score": total_score,
                "max_score": total_max_score,
                "percentage": percentage
            }, 200

        except HTTPException:
            raise
        except Exception:
            db.session.rollback()
            tb = traceback.format_exc()
            logging.error("Error while submitting assignment:\n%s", tb)
            assignment_ns.abort(500, "An internal server error occurred while submitting the assignment.")


# =====================================================
#   AI Generate Assignment
# =====================================================
@assignment_ns.route("/generate")
class GenerateAssignmentAPI(Resource):

    @assignment_ns.expect(generate_assignment_model)
    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        try:
            data = ai_generate_schema.load(request.get_json())
        except ValidationError as e:
            assignment_ns.abort(400, e.messages)

        try:
            check_content_safety(data)
            check_topic_domain(data)
        except GuardrailError as e:
            assignment_ns.abort(e.status_code, e.message)

        try:
            ai_result = generate_assignment_content(data)
        except GenAIAuthenticationError:
            assignment_ns.abort(
                502,
                "AI provider authentication failed. Check AIPIPE_TOKEN in backend/.env.",
            )
        except GeminiRateLimitError:
            logging.warning("AI assignment generation rate limited")
            assignment_ns.abort(429, "AI service is rate limited. Please try again in a minute.")
        except Exception:
            logging.exception("AI generation failed")
            assignment_ns.abort(500, "Failed to generate assignment")

        try:
            valid_questions = validate_question_output(ai_result.get("questions", []))
        except GuardrailError as e:
            assignment_ns.abort(e.status_code, e.message)

        return {
            "title": data["title"],
            "level": data["difficulty"],
            "questions": valid_questions
        }, 200

# =====================================================
#   AI Publish Assignment
# =====================================================
@assignment_ns.route("/publish-ai")
class PublishAIAssignmentAPI(Resource):

    @assignment_ns.expect(publish_ai_model)
    @jwt_required()
    def post(self):

        # 1. Role Check
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        # 2. Data Validation
        try:
            data = ai_publish_schema.load(request.get_json())
        except ValidationError as e:
            assignment_ns.abort(400, e.messages)

        # 3. Database Transaction
        try:
            # Create Assignment
            assignment = Assignment(
                title=data["title"],
                level=data["level"],
                deadline=ensure_utc(data.get("deadline")),
                class_id=data.get("class_id"),
                created_by=int(get_jwt_identity())
            )
            db.session.add(assignment)
            db.session.flush()  # Needed for assignment.id

            valid_question_count = 0

            for q in data["questions"]:

                # Skip invalid question text
                if not q.get("text"):
                    logging.warning("Skipping question: missing text")
                    continue

                options = q.get("options", [])

                # Must have at least 2 options
                if len(options) < 2:
                    logging.warning("Skipping question: less than 2 options")
                    continue

                # Must have at least one correct option
                correct_count = sum(
                    1 for opt in options if opt.get("is_correct") is True
                )
                if correct_count < 1:
                    logging.warning("Skipping question: no correct option")
                    continue

                valid_question_count += 1

                # Create Question
                question = Question(
                    text=q["text"],
                    marks=q.get("marks", 1),
                    negative_marks=q.get("negative_marks", 0),
                    assignment_id=assignment.id
                )
                db.session.add(question)
                db.session.flush()  # Needed for question.id

                # Create Options
                for opt in options:

                    # Skip invalid option
                    if not opt.get("option_text"):
                        logging.warning("Skipping option: missing text")
                        continue

                    option = AnswerOption(
                        option_text=opt["option_text"],
                        is_correct=opt.get("is_correct", False),
                        question_id=question.id
                    )
                    db.session.add(option)

            # Prevent empty assignment
            if valid_question_count == 0:
                db.session.rollback()
                assignment_ns.abort(400, "No valid questions generated from AI")

            # Commit everything
            db.session.commit()

            return {
                "message": "AI Assignment Published",
                "valid_questions": valid_question_count
            }, 201

        except HTTPException:
            raise
        except Exception:
            db.session.rollback()
            logging.exception("Error while publishing AI assignment")
            assignment_ns.abort(500, "Failed to publish AI assignment")


# =====================================================
#   Question Bank — List All Questions (Teacher)
# =====================================================

@assignment_ns.route("/questions/bank")
class QuestionBankAPI(Resource):

    @assignment_ns.response(200, "Success")
    @assignment_ns.response(403, "Only tutor allowed")
    @jwt_required()
    def get(self):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        questions = (
            Question.query
            .options(
                selectinload(Question.options),
                selectinload(Question.assignment),
            )
            .order_by(Question.assignment_id, Question.id)
            .all()
        )

        return [
            {
                "id": q.id,
                "text": q.text,
                "marks": q.marks,
                "negative_marks": q.negative_marks,
                "assignment_id": q.assignment_id,
                "assignment_title": q.assignment.title if q.assignment else None,
                "options": [
                    {
                        "id": o.id,
                        "option_text": o.option_text,
                        "is_correct": o.is_correct,
                    }
                    for o in q.options
                ],
            }
            for q in questions
        ], 200


# =====================================================
#   Question Bank — Import Questions Into Assignment
# =====================================================

@assignment_ns.route("/<int:assignment_id>/questions/import")
class ImportQuestionsAPI(Resource):

    @assignment_ns.expect(import_questions_model)
    @assignment_ns.response(201, "Questions imported", import_response_model)
    @assignment_ns.response(400, "Invalid input")
    @assignment_ns.response(403, "Only tutor allowed")
    @assignment_ns.response(404, "Assignment or questions not found")
    @jwt_required()
    def post(self, assignment_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        assignment = db.session.get(Assignment, assignment_id)
        if not assignment:
            assignment_ns.abort(404, "Assignment not found")

        try:
            data = import_questions_schema.load(request.get_json() or {})
        except ValidationError as e:
            assignment_ns.abort(400, e.messages)

        source_questions = (
            Question.query
            .options(selectinload(Question.options))
            .filter(Question.id.in_(data["question_ids"]))
            .all()
        )

        if not source_questions:
            assignment_ns.abort(404, "No matching questions found")

        try:
            created = []
            for src_q in source_questions:
                new_q = Question(
                    text=src_q.text,
                    marks=src_q.marks,
                    negative_marks=src_q.negative_marks,
                    assignment_id=assignment_id,
                )
                db.session.add(new_q)
                db.session.flush()

                new_opts = []
                for src_opt in src_q.options:
                    new_opt = AnswerOption(
                        option_text=src_opt.option_text,
                        is_correct=src_opt.is_correct,
                        question_id=new_q.id,
                    )
                    db.session.add(new_opt)
                    new_opts.append(new_opt)

                db.session.flush()

                created.append({
                    "id": new_q.id,
                    "text": new_q.text,
                    "marks": new_q.marks,
                    "negative_marks": new_q.negative_marks,
                    "options": [
                        {
                            "id": o.id,
                            "option_text": o.option_text,
                            "is_correct": o.is_correct,
                        }
                        for o in new_opts
                    ],
                })

            db.session.commit()
            return {"imported": len(created), "questions": created}, 201

        except HTTPException:
            raise
        except Exception:
            db.session.rollback()
            logging.exception("Error while importing questions")
            assignment_ns.abort(500, "Failed to import questions")


# =====================================================
#   Tutor Edit / Delete Question
# =====================================================

@assignment_ns.route("/<int:assignment_id>/question/<int:question_id>")
class EditDeleteQuestionAPI(Resource):

    @assignment_ns.response(200, "Question updated")
    @assignment_ns.response(404, "Question not found")
    @jwt_required()
    def put(self, assignment_id, question_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        question = db.session.get(Question, question_id)
        if not question or question.assignment_id != assignment_id:
            assignment_ns.abort(404, "Question not found")

        data = question_update_schema.load(request.get_json())
        if not data:
            assignment_ns.abort(400, "No fields to update")

        for key, value in data.items():
            setattr(question, key, value)

        db.session.commit()
        return {"message": "Question updated"}, 200

    @assignment_ns.response(200, "Question deleted")
    @assignment_ns.response(404, "Question not found")
    @jwt_required()
    def delete(self, assignment_id, question_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        question = db.session.get(Question, question_id)
        if not question or question.assignment_id != assignment_id:
            assignment_ns.abort(404, "Question not found")

        db.session.delete(question)
        db.session.commit()
        return {"message": "Question deleted"}, 200


# =====================================================
#   Tutor Edit / Delete Option
# =====================================================

@assignment_ns.route("/question/<int:question_id>/option/<int:option_id>")
class EditDeleteOptionAPI(Resource):

    @assignment_ns.response(200, "Option updated")
    @assignment_ns.response(404, "Option not found")
    @jwt_required()
    def put(self, question_id, option_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        option = db.session.get(AnswerOption, option_id)
        if not option or option.question_id != question_id:
            assignment_ns.abort(404, "Option not found")

        data = option_update_schema.load(request.get_json())
        if not data:
            assignment_ns.abort(400, "No fields to update")

        for key, value in data.items():
            setattr(option, key, value)

        db.session.commit()
        return {"message": "Option updated"}, 200

    @assignment_ns.response(200, "Option deleted")
    @assignment_ns.response(404, "Option not found")
    @jwt_required()
    def delete(self, question_id, option_id):
        if get_jwt().get("role") != "teacher":
            assignment_ns.abort(403, "Only tutor allowed")

        option = db.session.get(AnswerOption, option_id)
        if not option or option.question_id != question_id:
            assignment_ns.abort(404, "Option not found")

        db.session.delete(option)
        db.session.commit()
        return {"message": "Option deleted"}, 200


# =====================================================
#   AI Socratic Quiz Mistake Explainer & Adaptive Practice
# =====================================================

@assignment_ns.route("/ai-explain-mistake")
class AIExplainMistakeAPI(Resource):

    @assignment_ns.doc(security="Bearer")
    @assignment_ns.response(400, "Invalid request")
    @assignment_ns.response(403, "Unauthorized")
    @assignment_ns.response(404, "Question not found")
    @jwt_required()
    def post(self):
        """Explain why an MCQ option was incorrect using DB-verified correct answers."""
        if get_jwt().get("role") not in ("student", "teacher"):
            assignment_ns.abort(403, "Unauthorized")

        payload = request.get_json(silent=True) or {}
        question_id = payload.get("question_id")
        selected_option_id = payload.get("selected_option_id")

        if question_id is not None and selected_option_id is not None:
            question = db.session.get(Question, int(question_id))
            if not question:
                assignment_ns.abort(404, "Question not found")
            selected_opt = db.session.get(AnswerOption, int(selected_option_id))
            if not selected_opt or selected_opt.question_id != question.id:
                assignment_ns.abort(400, "Selected option does not belong to this question")

            correct_opt = next((o for o in question.options if o.is_correct), None)
            context = {
                "question_text": question.text,
                "options": [o.option_text for o in question.options],
                "selected_option": selected_opt.option_text,
                "correct_option": correct_opt.option_text if correct_opt else "",
            }
        else:
            q_text = str(payload.get("question_text") or "").strip()
            sel_text = str(payload.get("selected_option_text") or "").strip()
            cor_text = str(payload.get("correct_option_text") or "").strip()
            opts = payload.get("options") or []
            if not q_text or not sel_text or not cor_text:
                assignment_ns.abort(
                    400,
                    "Provide either question_id & selected_option_id, or question_text, selected_option_text, and correct_option_text",
                )
            context = {
                "question_text": q_text,
                "options": [str(o) for o in opts][:6],
                "selected_option": sel_text,
                "correct_option": cor_text,
            }

        def _generate():
            check_text_safety(
                f"{context['question_text']} {context['selected_option']}"
            )
            return explain_quiz_mistake(context)

        return run_ai_with_abort(assignment_ns, _generate), 200


@assignment_ns.route("/ai-practice")
class AIAdaptivePracticeAPI(Resource):

    @assignment_ns.doc(security="Bearer")
    @assignment_ns.response(400, "Invalid input")
    @assignment_ns.response(403, "Only students allowed")
    @jwt_required()
    def post(self):
        """Student: generate an ephemeral adaptive chemistry practice quiz."""
        if get_jwt().get("role") != "student":
            assignment_ns.abort(403, "Only students allowed")

        payload = request.get_json(silent=True) or {}
        raw_topic = str(payload.get("topic") or "").strip()

        try:
            difficulty = int(payload.get("difficulty") or 2)
        except (TypeError, ValueError):
            assignment_ns.abort(400, "difficulty must be an integer between 1 and 5")
        if not (1 <= difficulty <= 5):
            assignment_ns.abort(400, "difficulty must be between 1 and 5")

        try:
            num_questions = int(payload.get("num_questions") or 3)
        except (TypeError, ValueError):
            assignment_ns.abort(400, "num_questions must be an integer between 2 and 5")
        num_questions = max(2, min(5, num_questions))

        inferred_from_weak_area = False
        student_id = int(get_jwt_identity())
        if raw_topic:
            topic = raw_topic
            check_data = {"title": f"{topic} Practice", "topic": topic, "description": ""}
            try:
                check_content_safety(check_data)
                check_topic_domain(check_data)
            except GuardrailError as exc:
                assignment_ns.abort(exc.status_code, exc.message)
        else:
            weakest = (
                AssignmentAttempt.query.filter_by(student_id=student_id)
                .order_by(AssignmentAttempt.percentage.asc())
                .first()
            )
            if weakest:
                weak_assignment = db.session.get(Assignment, weakest.assignment_id)
                topic = (
                    f"{weak_assignment.title} (Chemistry Revision)"
                    if weak_assignment and weak_assignment.title
                    else "General Chemistry"
                )
                inferred_from_weak_area = True
            else:
                topic = "General Chemistry"

        gen_input = {
            "title": f"{topic} Practice",
            "topic": topic,
            "difficulty": difficulty,
            "num_questions": num_questions,
            "description": "Adaptive self-study practice quiz",
        }

        def _generate():
            ai_result = generate_assignment_content(gen_input)
            valid_questions = validate_question_output(ai_result.get("questions", []))
            return {
                "topic": topic,
                "difficulty": difficulty,
                "inferred_from_weak_area": inferred_from_weak_area,
                "questions": valid_questions,
            }

        return run_ai_with_abort(assignment_ns, _generate), 200

