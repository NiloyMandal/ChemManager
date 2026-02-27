from marshmallow import Schema, fields, validate


# ----------- REQUEST SCHEMAS -----------

class CreateSessionSchema(Schema):
    class_id = fields.Integer(required=True)


class MarkAttendanceSchema(Schema):
    qr_token = fields.String(required=True)


# ----------- RESPONSE SCHEMAS -----------

class AttendanceRecordSchema(Schema):
    student_id = fields.Integer()
    student_name = fields.String()
    status = fields.String()


class AttendanceListSchema(Schema):
    session_id = fields.Integer()
    attendance = fields.List(fields.Nested(AttendanceRecordSchema))
