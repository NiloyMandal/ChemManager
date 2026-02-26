from flask import request
from flask_restx import Namespace, Resource
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import and_

from extensions import db
from models import Assignment, Question, AnswerOption, Performance

from schemas.assignment_schema import (
    AssignmentCreateSchema,
    AssignmentResponseSchema,
    QuestionCreateSchema,
    OptionCreateSchema,
    AttemptSchema
)


assignment_ns = Namespace("assignments", description="Assignment APIs")

assignment_create_schema = AssignmentCreateSchema()
assignment_response_schema = AssignmentResponseSchema()
question_create_schema = QuestionCreateSchema()
option_create_schema = OptionCreateSchema()
attempt_schema = AttemptSchema()


# ---------------------------------------------------
# 1️⃣ Tutor Create Assignment
# ---------------------------------------------------
@assignment_ns.route("/")
class CreateAssignmentAPI(Resource):

    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor allowed"}, 403

        data = assignment_create_schema.load(request.get_json())

        assignment = Assignment(
            title=data["title"],
            level=data["level"],
            deadline=data.get("deadline"),
            created_by=get_jwt_identity()
        )

        db.session.add(assignment)
        db.session.commit()

        return assignment_response_schema.dump(assignment), 201


# ---------------------------------------------------
# 2️⃣ Get Assignments By Level (Student)
# ---------------------------------------------------
@assignment_ns.route("/level/<int:level>")
class AssignmentsByLevelAPI(Resource):

    @jwt_required()
    def get(self, level):

        if level not in [1, 2, 3, 4, 5]:
            return {"message": "Invalid level"}, 400

        assignments = Assignment.query.filter_by(level=level).all()

        return {
            "assignments": [
                assignment_response_schema.dump(a)
                for a in assignments
            ]
        }, 200


# ---------------------------------------------------
# 3️⃣ Get Assignment With Questions
# ---------------------------------------------------
@assignment_ns.route("/<int:assignment_id>")
class GetAssignmentAPI(Resource):

    @jwt_required()
    def get(self, assignment_id):

        assignment = Assignment.query.get(assignment_id)
        if not assignment:
            return {"message": "Assignment not found"}, 404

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

        return {
            "id": assignment.id,
            "title": assignment.title,
            "level": assignment.level,
            "deadline": assignment.deadline,
            "questions": questions_data
        }, 200


# ---------------------------------------------------
# 4️⃣ Tutor Add Question
# ---------------------------------------------------
@assignment_ns.route("/<int:assignment_id>/question")
class AddQuestionAPI(Resource):

    @jwt_required()
    def post(self, assignment_id):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor allowed"}, 403

        assignment = Assignment.query.get(assignment_id)
        if not assignment:
            return {"message": "Assignment not found"}, 404

        data = question_create_schema.load(request.get_json())

        question = Question(
            text=data["text"],
            assignment_id=assignment_id
        )

        db.session.add(question)
        db.session.commit()

        return {"message": "Question added"}, 201


# ---------------------------------------------------
# 5️⃣ Tutor Add Option
# ---------------------------------------------------
@assignment_ns.route("/question/<int:question_id>/option")
class AddOptionAPI(Resource):

    @jwt_required()
    def post(self, question_id):

        if get_jwt().get("role") != "teacher":
            return {"message": "Only tutor allowed"}, 403

        question = Question.query.get(question_id)
        if not question:
            return {"message": "Question not found"}, 404

        data = option_create_schema.load(request.get_json())

        option = AnswerOption(
            option_text=data["option_text"],
            is_correct=data["is_correct"],
            question_id=question_id
        )

        db.session.add(option)
        db.session.commit()

        return {"message": "Option added"}, 201


# ---------------------------------------------------
# 6️⃣ Student Attempt Question
# ---------------------------------------------------
@assignment_ns.route("/attempt")
class AttemptQuestionAPI(Resource):

    @jwt_required()
    def post(self):

        if get_jwt().get("role") != "student":
            return {"message": "Only students allowed"}, 403

        data = attempt_schema.load(request.get_json())

        option = AnswerOption.query.get(data["selected_option_id"])

        if not option:
            return {"message": "Invalid option"}, 400

        score = 1.0 if option.is_correct else 0.0

        performance = Performance(
            student_id=get_jwt_identity(),
            question_id=data["question_id"],
            score=score
        )

        db.session.add(performance)
        db.session.commit()

        return {
            "correct": option.is_correct,
            "score": score
        }, 200


# ---------------------------------------------------
# 7️⃣ View Student Performance
# ---------------------------------------------------
@assignment_ns.route("/performance")
class ViewPerformanceAPI(Resource):

    @jwt_required()
    def get(self):

        if get_jwt().get("role") != "student":
            return {"message": "Only students allowed"}, 403

        student_id = get_jwt_identity()

        records = Performance.query.filter_by(student_id=student_id).all()

        total_score = sum(r.score for r in records)

        return {
            "total_attempts": len(records),
            "total_score": total_score
        }, 200
