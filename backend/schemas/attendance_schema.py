from marshmallow import Schema, fields, validate
from datetime import datetime


# ----------- REQUEST SCHEMAS -----------

class CreateSessionSchema(Schema):
    class_id = fields.Integer(required=True)


class MarkAttendanceSchema(Schema):
    qr_token = fields.String(required=True)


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
    status = fields.String()


class AttendanceListSchema(Schema):
    session_id = fields.Integer()
    attendance = fields.List(fields.Nested(AttendanceRecordSchema))
