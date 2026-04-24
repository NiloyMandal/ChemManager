from datetime import datetime, timedelta, timezone

from extensions import db
from models import Announcement, Assignment, CoachingClass, Doubt, Meeting, Performance, Role, User


def _make_user(name, email, role, class_id=None, parent_id=None):
    return User(
        name=name,
        email=email,
        password_hash="hashed",
        role=role,
        class_id=class_id,
        parent_id=parent_id,
    )


def test_assignment_notification_passes_pdf_attachment(app, monkeypatch):
    from celery_app import celery_tasks

    captured = []

    def fake_send_email_with_log(*args, **kwargs):
        captured.append((args, kwargs))

    monkeypatch.setattr(celery_tasks, "send_email_with_log", fake_send_email_with_log)
    monkeypatch.setattr(celery_tasks, "build_assignment_pdf", lambda assignment, student, is_reminder=False: b"%PDF-assignment")

    with app.app_context():
        student_role = Role.query.filter_by(name="student").one()
        teacher_role = Role.query.filter_by(name="teacher").one()

        coaching_class = CoachingClass(class_name="Organic Chemistry")
        db.session.add(coaching_class)
        db.session.flush()

        teacher = _make_user("Teacher", "teacher@example.com", teacher_role)
        student = _make_user("Student", "student@example.com", student_role, class_id=coaching_class.id)
        db.session.add_all([teacher, student])
        db.session.flush()

        assignment = Assignment(
            title="Hydrocarbons Worksheet",
            level=2,
            deadline=datetime.now(timezone.utc) + timedelta(days=2),
            class_id=coaching_class.id,
            created_by=teacher.id,
        )
        db.session.add(assignment)
        db.session.commit()

        celery_tasks.send_assignment_notification_email.run(assignment.id)

    assert len(captured) == 1
    _, kwargs = captured[0]
    assert kwargs["attachment_bytes"] == b"%PDF-assignment"
    assert kwargs["attachment_filename"] == f"assignment-{assignment.id}-student-{student.id}.pdf"


def test_performance_report_falls_back_to_html_when_pdf_fails(app, monkeypatch):
    from celery_app import celery_tasks
    from celery_app.services.pdf_service import PDFRenderError

    captured = []

    def fake_send_email_with_log(*args, **kwargs):
        captured.append((args, kwargs))

    monkeypatch.setattr(celery_tasks, "send_email_with_log", fake_send_email_with_log)

    def failing_pdf(*args, **kwargs):
        raise PDFRenderError("renderer unavailable")

    monkeypatch.setattr(celery_tasks, "build_performance_pdf", failing_pdf)

    report_month = datetime.now(timezone.utc).replace(day=1)

    with app.app_context():
        student_role = Role.query.filter_by(name="student").one()
        parent_role = Role.query.filter_by(name="parent").one()

        parent = _make_user("Parent", "parent@example.com", parent_role)
        db.session.add(parent)
        db.session.flush()

        student = _make_user(
            "Student",
            "student@example.com",
            student_role,
            parent_id=parent.id,
        )
        db.session.add(student)
        db.session.flush()

        performance = Performance(
            student_id=student.id,
            assignment_average=82,
            experiment_average=78,
            overall_average=80,
            total_assignment_score=164,
            total_assignment_max_score=200,
            total_experiment_score=78,
            total_experiment_max_score=100,
            last_updated=report_month + timedelta(days=10),
        )
        db.session.add(performance)
        db.session.commit()

        monkeypatch.setattr(celery_tasks, "get_previous_month_performances", lambda: [performance])

        celery_tasks.monthly_performance_report.run()

    assert len(captured) == 1
    args, kwargs = captured[0]
    assert args[0] == "parent@example.com"
    assert kwargs["attachment_bytes"] is None
    assert kwargs["attachment_filename"] is None
    assert "Performance Report" in args[1]


def test_doubt_reply_attaches_pdf(app, monkeypatch):
    from celery_app import celery_tasks

    captured = []

    def fake_send_email_with_log(*args, **kwargs):
        captured.append((args, kwargs))

    monkeypatch.setattr(celery_tasks, "send_email_with_log", fake_send_email_with_log)
    monkeypatch.setattr(celery_tasks, "build_doubt_reply_pdf", lambda doubt: b"%PDF-doubt")

    with app.app_context():
        student_role = Role.query.filter_by(name="student").one()
        teacher_role = Role.query.filter_by(name="teacher").one()

        student = _make_user("Student", "student@example.com", student_role)
        teacher = _make_user("Tutor", "tutor@example.com", teacher_role)
        db.session.add_all([student, teacher])
        db.session.flush()

        doubt = Doubt(
            question_text="Why is benzene aromatic?",
            tutor_reply="Because it satisfies Huckel's rule.",
            status="resolved",
            student_id=student.id,
            tutor_id=teacher.id,
            replied_at=datetime.now(timezone.utc),
        )
        db.session.add(doubt)
        db.session.commit()

        celery_tasks.send_doubt_reply_email.run(doubt.id)

    assert len(captured) == 1
    _, kwargs = captured[0]
    assert kwargs["attachment_bytes"] == b"%PDF-doubt"
    assert kwargs["attachment_filename"] == f"doubt-response-{doubt.id}.pdf"