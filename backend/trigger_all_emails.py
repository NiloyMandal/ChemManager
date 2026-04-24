"""
trigger_all_emails.py — One-shot script to fire every email task once and
verify PDF generation.  Runs tasks synchronously inside a Flask app context
(no Celery broker / worker required).

Usage:
    cd backend
    source venv/bin/activate          # or .venv
    python trigger_all_emails.py

What it does:
  • Periodic tasks  — calls monthly_fee_reminder, monthly_performance_report,
                      send_assignment_reminders, send_class_reminders,
                      send_meeting_reminders directly.
  • Event tasks     — looks up the first Assignment, Announcement, Doubt,
                      Meeting and CoachingClass in the DB and fires the
                      corresponding notification task for each.
  • PDF check       — before running tasks, attempts to render each PDF type
                      once using the first available DB record and prints
                      pass/fail + file size.
  • All output is written to the console with clear section headers.
"""

import logging
import sys
import traceback
from datetime import datetime, timezone

# ── Logging setup ──────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("trigger_all_emails")

# ── Bootstrap Flask app ────────────────────────────────────────────────────────
from app import create_app  # noqa: E402 — must come after logging config

app = create_app()

# ── Helpers ────────────────────────────────────────────────────────────────────

PASS = "\033[92m✔\033[0m"
FAIL = "\033[91m✘\033[0m"
SKIP = "\033[93m–\033[0m"
BOLD = "\033[1m"
RESET = "\033[0m"


def _header(title):
    line = "─" * 70
    print(f"\n{BOLD}{line}{RESET}")
    print(f"{BOLD}  {title}{RESET}")
    print(f"{BOLD}{line}{RESET}")


def _run_task(label, task_fn, *args):
    """Call a Celery task function directly (no broker) and report outcome."""
    try:
        logger.info("▶  Starting: %s", label)
        task_fn(*args)
        print(f"  {PASS}  {label}")
        return True
    except SystemExit:
        raise
    except Exception:
        print(f"  {FAIL}  {label}")
        traceback.print_exc()
        return False


def _check_pdf(label, builder_fn, *args):
    """Call a PDF builder directly and report byte size."""
    try:
        pdf_bytes = builder_fn(*args)
        if pdf_bytes:
            print(f"  {PASS}  PDF OK  {label}  ({len(pdf_bytes):,} bytes)")
        else:
            print(f"  {SKIP}  PDF empty  {label}")
    except Exception as exc:
        print(f"  {FAIL}  PDF FAIL  {label}  — {exc}")


# ══════════════════════════════════════════════════════════════════════════════
# Main
# ══════════════════════════════════════════════════════════════════════════════

with app.app_context():
    from models import (
        Announcement,
        Assignment,
        CoachingClass,
        Doubt,
        Meeting,
    )
    from celery_app.services.pdf_service import (
        build_fee_pdf,
        build_performance_pdf,
        build_assignment_pdf,
        build_announcement_pdf,
        build_doubt_reply_pdf,
        build_meeting_pdf,
        build_class_schedule_pdf,
        _WEASYPRINT_AVAILABLE,
    )
    from celery_app.services.fee_service import get_pending_fees
    from celery_app.services.performance_service import get_previous_month_performances
    from celery_app.celery_tasks import (
        monthly_fee_reminder,
        monthly_performance_report,
        send_assignment_notification_email,
        send_announcement_emails,
        send_doubt_reply_email,
        send_meeting_notification_email,
        send_class_schedule_email,
        send_assignment_reminders,
        send_class_reminders,
        send_meeting_reminders,
    )

    # ── 0. WeasyPrint status ───────────────────────────────────────────────────
    _header("0 / WeasyPrint availability")
    if _WEASYPRINT_AVAILABLE:
        print(f"  {PASS}  WeasyPrint is installed — PDFs will be generated")
    else:
        print(f"  {SKIP}  WeasyPrint is NOT installed — PDF attachments will be skipped")
        print("        Install system libraries then: pip install weasyprint")

    # ── 1. PDF smoke test ─────────────────────────────────────────────────────
    _header("1 / PDF smoke test (renders one sample PDF per type)")

    # Fee PDF
    fees = get_pending_fees()
    if fees:
        fee = fees[0]
        student = getattr(fee, "student", None)
        if student:
            _check_pdf("fee statement", build_fee_pdf, student, fee)
        else:
            print(f"  {SKIP}  fee statement — no student linked to fee {fee.id}")
    else:
        print(f"  {SKIP}  fee statement — no pending fees in DB")

    # Performance PDF
    performances = get_previous_month_performances()
    if performances:
        perf = performances[0]
        student = getattr(perf, "student", None)
        parent = getattr(student, "parent", None) if student else None
        report_month = datetime.now(timezone.utc).replace(day=1)
        if student:
            _check_pdf(
                "performance report",
                lambda: build_performance_pdf(student, perf, report_month, parent=parent),
            )
        else:
            print(f"  {SKIP}  performance report — no student on perf record")
    else:
        print(f"  {SKIP}  performance report — no performance records for previous month")

    # Assignment PDF
    assignment = Assignment.query.first()
    if assignment:
        from models import User, Role
        student = User.query.join(Role).filter(Role.name == "student").first()
        if student:
            _check_pdf("assignment", build_assignment_pdf, assignment, student)
        else:
            print(f"  {SKIP}  assignment PDF — no student users in DB")
    else:
        print(f"  {SKIP}  assignment PDF — no assignments in DB")

    # Announcement PDF
    announcement = Announcement.query.first()
    if announcement:
        from models import User, Role
        student = User.query.join(Role).filter(Role.name == "student").first()
        if student:
            _check_pdf("announcement", build_announcement_pdf, announcement, student)
        else:
            print(f"  {SKIP}  announcement PDF — no student users in DB")
    else:
        print(f"  {SKIP}  announcement PDF — no announcements in DB")

    # Doubt reply PDF
    doubt = Doubt.query.first()
    if doubt:
        _check_pdf("doubt reply", build_doubt_reply_pdf, doubt)
    else:
        print(f"  {SKIP}  doubt reply PDF — no doubts in DB")

    # Meeting PDF
    meeting = Meeting.query.first()
    if meeting:
        from models import User
        user = meeting.organizer or User.query.first()
        if user:
            _check_pdf("meeting", build_meeting_pdf, meeting, user)
        else:
            print(f"  {SKIP}  meeting PDF — no users in DB")
    else:
        print(f"  {SKIP}  meeting PDF — no meetings in DB")

    # Class schedule PDF
    coaching_class = CoachingClass.query.first()
    if coaching_class:
        from models import User
        student = User.query.filter_by(class_id=coaching_class.id).first()
        if student:
            _check_pdf("class schedule", build_class_schedule_pdf, coaching_class, student)
        else:
            print(f"  {SKIP}  class schedule PDF — no students enrolled in class {coaching_class.id}")
    else:
        print(f"  {SKIP}  class schedule PDF — no coaching classes in DB")

    # ── 2. Periodic tasks ─────────────────────────────────────────────────────
    _header("2 / Periodic tasks")

    _run_task("monthly_fee_reminder", monthly_fee_reminder)
    _run_task("monthly_performance_report", monthly_performance_report)
    _run_task("send_assignment_reminders", send_assignment_reminders)
    _run_task("send_class_reminders", send_class_reminders)
    _run_task("send_meeting_reminders", send_meeting_reminders)

    # ── 3. Event-driven tasks ─────────────────────────────────────────────────
    _header("3 / Event-driven tasks (first DB record each)")

    if assignment:
        _run_task(
            f"send_assignment_notification_email (assignment_id={assignment.id})",
            send_assignment_notification_email,
            assignment.id,
        )
    else:
        print(f"  {SKIP}  send_assignment_notification_email — no assignments in DB")

    if announcement:
        _run_task(
            f"send_announcement_emails (announcement_id={announcement.id})",
            send_announcement_emails,
            announcement.id,
        )
    else:
        print(f"  {SKIP}  send_announcement_emails — no announcements in DB")

    if doubt:
        _run_task(
            f"send_doubt_reply_email (doubt_id={doubt.id})",
            send_doubt_reply_email,
            doubt.id,
        )
    else:
        print(f"  {SKIP}  send_doubt_reply_email — no doubts in DB")

    if meeting:
        _run_task(
            f"send_meeting_notification_email (meeting_id={meeting.id})",
            send_meeting_notification_email,
            meeting.id,
        )
    else:
        print(f"  {SKIP}  send_meeting_notification_email — no meetings in DB")

    if coaching_class:
        _run_task(
            f"send_class_schedule_email (class_id={coaching_class.id})",
            send_class_schedule_email,
            coaching_class.id,
        )
    else:
        print(f"  {SKIP}  send_class_schedule_email — no coaching classes in DB")

    # ── Done ──────────────────────────────────────────────────────────────────
    _header("Done")
    print()
