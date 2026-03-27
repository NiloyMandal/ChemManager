from marshmallow import Schema, fields, validate
from datetime import datetime


# ----------- REQUEST SCHEMAS -----------

class CreateSessionSchema(Schema):
    class_id = fields.Integer(required=True)


class MarkAttendanceSchema(Schema):

    otp = fields.Integer(
        required=True,
        validate=validate.Range(min=100000, max=999999)
    )
    class_id = fields.Integer(required=True)



class CalendarQuerySchema(Schema):
    class_id = fields.Integer(required=True)
    month = fields.Integer(required=True, validate=validate.Range(min=1, max=12))
    year = fields.Integer(required=True, validate=validate.Range(min=2000, max=2100))


class StudentCalendarQuerySchema(Schema):
    class_id = fields.Integer(load_default=None)
    month = fields.Integer(required=True, validate=validate.Range(min=1, max=12))
    year = fields.Integer(required=True, validate=validate.Range(min=2000, max=2100))


# ----------- RESPONSE SCHEMAS -----------

class AttendanceRecordSchema(Schema):
    student_id = fields.Integer()
    student_name = fields.String()
    status = fields.String(validate=validate.OneOf(["present", "absent"]))


class AttendanceListSchema(Schema):
    session_id = fields.Integer()
    attendance = fields.List(fields.Nested(AttendanceRecordSchema))
