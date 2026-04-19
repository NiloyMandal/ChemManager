# backend/celery_app/celery_tasks.py

from datetime import datetime, timedelta, timezone
from celery import shared_task
from celery.utils.log import get_task_logger

from extensions import db
from models import (
    Assignment,
    Announcement,
    CoachingClass,
    Doubt,
    EmailLog,
    Meeting,
    Role,
    User,
)
from .services.email_service import send_email_with_log
from .services.email_templates import (
    assignment_email_template,
    announcement_template,
    class_schedule_template,
    doubt_reply_template,
    meeting_template,
)
from .services.fee_service import (
    get_pending_fees,
    build_fee_email,
)
from .services.performance_service import (
    get_previous_month_performances,
    build_performance_email,
)

logger = get_task_logger(__name__)


def _normalize_datetime(value):
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _already_sent(recipient_email, related_type, related_id, subject):
    return (
        EmailLog.query.filter_by(
            recipient_email=recipient_email,
            related_type=related_type,
            related_id=related_id,
            subject=subject,
            status="sent",
        ).first()
        is not None
    )


def _send_bulk_emails(subject, recipients, html_builder, related_type, related_id, chunk_size=50):
    recipients = [u for u in recipients if getattr(u, "email", None)]
    logger.info(
        "Sending email batch: related=%s:%s recipients=%d",
        related_type,
        related_id,
        len(recipients),
    )

    for offset in range(0, len(recipients), chunk_size):
        for recipient in recipients[offset : offset + chunk_size]:
            if _already_sent(recipient.email, related_type, related_id, subject):
                logger.info("Skipping duplicate email to %s", recipient.email)
                continue

            html_content = html_builder(recipient)
            send_email_with_log(
                recipient.email,
                subject,
                html_content,
                related_type,
                related_id,
            )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def monthly_fee_reminder(self):
    logger.info("Running monthly fee reminder task")

    fees = get_pending_fees()

    for fee in fees:
        student = getattr(fee, "student", None)
        if not student:
            logger.warning("Skipping fee record without student")
            continue

        content = build_fee_email(student, fee)
        subject = "Monthly Fee Reminder"

        if student.email:
            send_email_with_log(
                student.email,
                subject,
                content,
                "fee",
                fee.id,
            )

        parent = getattr(student, "parent", None)
        if parent and getattr(parent, "email", None):
            send_email_with_log(
                parent.email,
                subject,
                content,
                "fee",
                fee.id,
            )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def monthly_performance_report(self):
    logger.info("Running monthly performance report task")

    performances = get_previous_month_performances()
    total_records = len(performances)
    emails_sent = 0
    skipped_missing_student = 0
    skipped_missing_parent = 0
    skipped_missing_email = 0
    skipped_duplicate = 0

    if not performances:
        logger.info("No performance data found for previous month")
        return

    report_month = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0) - timedelta(days=1)
    report_month = report_month.replace(day=1)
    subject_template = f"Student Performance Report - {report_month.strftime('%B %Y')}"

    latest_by_student = {}
    for perf in performances:
        student_id = getattr(perf, "student_id", None)
        if student_id is None:
            continue

        existing = latest_by_student.get(student_id)
        if existing is None or (perf.last_updated and existing.last_updated and perf.last_updated > existing.last_updated):
            latest_by_student[student_id] = perf

    for perf in latest_by_student.values():
        student = getattr(perf, "student", None)
        if not student:
            skipped_missing_student += 1
            logger.warning("Skipping performance record %s with missing student", perf.student_id)
            continue

        parent = getattr(student, "parent", None)
        if not parent:
            skipped_missing_parent += 1
            logger.warning("Skipping performance report for student %s because parent is missing", student.id)
            continue

        parent_email = getattr(parent, "email", None)
        if not parent_email:
            skipped_missing_email += 1
            logger.warning("Skipping performance report for student %s because parent email is missing", student.id)
            continue

        subject = subject_template
        if _already_sent(parent_email, "performance", perf.student_id, subject):
            skipped_duplicate += 1
            logger.info("Skipping duplicate performance email to %s for perf %s", parent_email, perf.student_id)
            continue

        content = build_performance_email(student, perf, report_month, parent=parent)
        if not content or not content.strip():
            logger.warning("Skipping performance report for student %s because email content is empty", student.id)
            continue

        send_email_with_log(
            parent_email,
            subject,
            content,
            "performance",
            perf.student_id,
        )
        emails_sent += 1

    logger.info(
        "Monthly performance report completed: total_records=%s emails_sent=%s skipped_missing_student=%s skipped_missing_parent=%s skipped_missing_email=%s skipped_duplicate=%s",
        total_records,
        emails_sent,
        skipped_missing_student,
        skipped_missing_parent,
        skipped_missing_email,
        skipped_duplicate,
    )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_assignment_notification_email(self, assignment_id):
    logger.info("Starting assignment notification task for assignment_id=%s", assignment_id)

    assignment = db.session.get(Assignment, assignment_id)
    if not assignment:
        logger.warning("Assignment %s not found", assignment_id)
        return

    if assignment.class_id:
        recipients = User.query.filter_by(class_id=assignment.class_id).all()
    else:
        recipients = User.query.join(Role).filter(Role.name == "student").all()

    if not recipients:
        logger.warning("No recipients found for assignment %s", assignment_id)
        return

    subject = f"New Assignment: {assignment.title}"
    _send_bulk_emails(
        subject,
        recipients,
        lambda student: assignment_email_template(assignment, student),
        "assignment",
        assignment.id,
    )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_announcement_emails(self, announcement_id):
    logger.info("Starting announcement email task for announcement_id=%s", announcement_id)

    announcement = db.session.get(Announcement, announcement_id)
    if not announcement:
        logger.warning("Announcement %s not found", announcement_id)
        return

    if announcement.batch_id:
        recipients = User.query.filter_by(class_id=announcement.batch_id).all()
    else:
        recipients = User.query.join(Role).filter(Role.name == "student").all()

    if not recipients:
        logger.warning("No recipients found for announcement %s", announcement_id)
        return

    subject = f"Announcement: {announcement.title}"
    _send_bulk_emails(
        subject,
        recipients,
        lambda student: announcement_template(announcement, student),
        "announcement",
        announcement.id,
    )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_doubt_reply_email(self, doubt_id):
    logger.info("Starting doubt reply email task for doubt_id=%s", doubt_id)

    doubt = db.session.get(Doubt, doubt_id)
    if not doubt:
        logger.warning("Doubt %s not found", doubt_id)
        return

    if not doubt.student or not getattr(doubt.student, "email", None):
        logger.warning("No email recipient found for doubt %s", doubt_id)
        return

    subject = "Your doubt has been answered"
    html_content = doubt_reply_template(doubt)
    send_email_with_log(
        doubt.student.email,
        subject,
        html_content,
        "doubt",
        doubt.id,
    )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_meeting_notification_email(self, meeting_id):
    logger.info("Starting meeting notification task for meeting_id=%s", meeting_id)

    meeting = db.session.get(Meeting, meeting_id)
    if not meeting:
        logger.warning("Meeting %s not found", meeting_id)
        return

    recipients = []
    if meeting.organizer and getattr(meeting.organizer, "email", None):
        recipients.append(meeting.organizer)
    if meeting.participant and getattr(meeting.participant, "email", None):
        recipients.append(meeting.participant)

    if not recipients:
        logger.warning("No recipients found for meeting %s", meeting_id)
        return

    subject = f"Meeting Scheduled: {meeting.meeting_name or 'Upcoming Meeting'}"
    for user in {recipient.email: recipient for recipient in recipients}.values():
        html_content = meeting_template(meeting, user)
        send_email_with_log(
            user.email,
            subject,
            html_content,
            "meeting",
            meeting.id,
        )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_class_schedule_email(self, class_id):
    logger.info("Starting class schedule email task for class_id=%s", class_id)

    coaching_class = db.session.get(CoachingClass, class_id)
    if not coaching_class:
        logger.warning("Coaching class %s not found", class_id)
        return

    recipients = User.query.filter_by(class_id=coaching_class.id).all()
    if not recipients:
        logger.warning("No students found for coaching class %s", class_id)
        return

    subject = f"Class Scheduled: {coaching_class.class_name}"
    _send_bulk_emails(
        subject,
        recipients,
        lambda student: class_schedule_template(coaching_class, student),
        "class",
        coaching_class.id,
    )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_assignment_reminders(self):
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(hours=24)
    logger.info("Running assignment reminder task from %s to %s", now.isoformat(), cutoff.isoformat())

    assignments = Assignment.query.filter(
        Assignment.deadline.is_not(None),
        Assignment.deadline > now,
        Assignment.deadline <= cutoff,
    ).all()

    for assignment in assignments:
        if assignment.class_id:
            recipients = User.query.filter_by(class_id=assignment.class_id).all()
        else:
            recipients = User.query.join(Role).filter(Role.name == "student").all()

        if not recipients:
            logger.warning("No recipients for assignment reminder %s", assignment.id)
            continue

        subject = f"Reminder: '{assignment.title}' is due within 24 hours"
        _send_bulk_emails(
            subject,
            recipients,
            lambda student: assignment_email_template(assignment, student),
            "assignment",
            assignment.id,
        )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_class_reminders(self):
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(hours=1)
    logger.info("Running class reminder task from %s to %s", now.isoformat(), cutoff.isoformat())

    classes = CoachingClass.query.filter(
        CoachingClass.scheduled_datetime.is_not(None),
        CoachingClass.scheduled_datetime > now,
        CoachingClass.scheduled_datetime <= cutoff,
    ).all()

    for coaching_class in classes:
        recipients = User.query.filter_by(class_id=coaching_class.id).all()
        if not recipients:
            logger.warning("No students for class reminder %s", coaching_class.id)
            continue

        subject = f"Reminder: '{coaching_class.class_name}' starts in one hour"
        _send_bulk_emails(
            subject,
            recipients,
            lambda student: class_schedule_template(coaching_class, student),
            "class",
            coaching_class.id,
        )


@shared_task(
    bind=True,
    autoretry_for=(Exception,),
    retry_backoff=5,
    retry_kwargs={"max_retries": 5},
)
def send_meeting_reminders(self):
    now = datetime.now(timezone.utc)
    cutoff = now + timedelta(hours=1)
    logger.info("Running meeting reminder task from %s to %s", now.isoformat(), cutoff.isoformat())

    meetings = Meeting.query.filter(
        Meeting.status == "scheduled",
        Meeting.scheduled_at.is_not(None),
        Meeting.scheduled_at > now,
        Meeting.scheduled_at <= cutoff,
    ).all()

    for meeting in meetings:
        recipients = []
        if meeting.organizer and getattr(meeting.organizer, "email", None):
            recipients.append(meeting.organizer)
        if meeting.participant and getattr(meeting.participant, "email", None):
            recipients.append(meeting.participant)

        if not recipients:
            logger.warning("No recipients for meeting reminder %s", meeting.id)
            continue

        subject = f"Upcoming meeting: {meeting.meeting_name or 'Scheduled meeting'}"
        for user in {recipient.email: recipient for recipient in recipients}.values():
            if _already_sent(user.email, "meeting", meeting.id, subject):
                logger.info("Skipping duplicate meeting reminder to %s", user.email)
                continue

            html_content = meeting_template(meeting, user)
            send_email_with_log(
                user.email,
                subject,
                html_content,
                "meeting",
                meeting.id,
            )
