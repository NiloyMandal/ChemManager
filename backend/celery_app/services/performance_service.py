# controllers/celery/services/performance_service.py

from html import escape
from models.performance import Performance
from sqlalchemy.orm import joinedload
from datetime import datetime, timezone


def get_current_month_performances():
    """
    Only fetch performances updated in current month
    """

    now = datetime.now(timezone.utc)

    start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    return (
        Performance.query
        .options(joinedload(Performance.student))
        .filter(Performance.last_updated >= start)
        .all()
    )


def build_performance_email(student, perf):

    month_str = datetime.now(timezone.utc).strftime("%B %Y")

    return f"""
    <h2>Performance Report - {month_str}</h2>

    <p>Dear Parent,</p>

    <p>Your child <b>{escape(student.name or "")}</b> has the following performance:</p>

    <ul>
        <li>Assignment Average: {perf.assignment_average}</li>
        <li>Experiment Average: {perf.experiment_average}</li>
        <li><b>Overall Average: {perf.overall_average}</b></li>
    </ul>

    <p>Keep supporting your child for continuous improvement.</p>

    <br>
    <p><i>This is an automated message.</i></p>
    """
