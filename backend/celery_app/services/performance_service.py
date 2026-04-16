# controllers/celery/services/performance_service.py

from datetime import datetime, timedelta, timezone
from html import escape
from models.performance import Performance
from sqlalchemy.orm import joinedload


def get_previous_month_performances():
    """Fetch performance records updated during the previous UTC month."""

    now = datetime.now(timezone.utc)
    current_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    previous_month_end = current_month_start - timedelta(microseconds=1)
    previous_month_start = previous_month_end.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    return (
        Performance.query
        .options(joinedload(Performance.student))
        .filter(
            Performance.last_updated >= previous_month_start,
            Performance.last_updated <= previous_month_end,
        )
        .all()
    )


def build_performance_email(student, perf, report_month, parent=None):
    report_month_name = report_month.strftime("%B %Y")
    parent_name = escape(getattr(parent, "name", "Parent") or "Parent")
    trend_value = perf.overall_average or 0

    if trend_value >= 80:
        trend = "Excellent"
    elif trend_value >= 60:
        trend = "Good"
    else:
        trend = "Needs Improvement"

    student_name = escape(getattr(student, "name", "Student") or "Student")
    assignment_avg = round(perf.assignment_average or 0, 2)
    experiment_avg = round(perf.experiment_average or 0, 2)
    overall_avg = round(perf.overall_average or 0, 2)

    return f"""
    <h2>Performance Report - {report_month_name}</h2>

    <p>Dear {parent_name},</p>

    <p>Your child <b>{student_name}</b> has the following performance summary for {report_month_name}:</p>

    <ul>
        <li>Assignment Average: <b>{assignment_avg}</b></li>
        <li>Experiment Average: <b>{experiment_avg}</b></li>
        <li>Overall Average: <b>{overall_avg}</b></li>
        <li><strong>Overall Performance:</strong> {trend}</li>
    </ul>

    <p>Keep supporting your child for continuous improvement.</p>
    <p>For any queries, feel free to contact us.</p>

    <br>
    <p><i>This is an automated message.</i></p>
    """
