"""Integration tests for admin (teacher) cross-module workflows.

Covers end-to-end scenarios that span multiple API namespaces:
  1. Batch → Student lifecycle
  2. Batch → Schedule → Assignment content pipeline
  3. Fee collection pipeline across students
  4. Attendance session lifecycle (create → mark → roster → close)
  5. Announcement + Doubt communication pipeline
  6. Student reassignment impact on schedule/fee/attendance visibility
"""

import json
import pytest
from datetime import datetime, timedelta, timezone


# ── Helpers ─────────────────────────────────────────────────────────

def _post_json(client, url, data, token):
    return client.post(
        url,
        data=json.dumps(data),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
    )


def _put_json(client, url, data, token):
    return client.put(
        url,
        data=json.dumps(data),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
    )


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


# ══════════════════════════════════════════════════════════════════════
# 1. BATCH → STUDENT LIFECYCLE
# ══════════════════════════════════════════════════════════════════════

class TestBatchStudentWorkflow:
    """Admin creates batch, enrolls student, updates enrollment, deletes batch."""

    def test_create_batch_and_verify_student_enrollment(
        self, app, client, teacher_token
    ):
        """Create a batch, create a student assigned to it, verify via student list."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        # 1. Create a coaching batch
        resp = _post_json(client, "/api/coaching", {"class_name": "NEET Batch 1"}, t_tok)
        assert resp.status_code == 201
        batch_id = resp.get_json()["id"]

        # 2. Create a student in this batch
        s_tok, s_id = _make_user(
            app, name="Batch Student", email="batch-s@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )

        # 3. Teacher lists all students — student should appear with correct class
        resp = _get(client, "/api/students/all", t_tok)
        assert resp.status_code == 200
        students = resp.get_json()
        match = [s for s in students if s["id"] == s_id]
        assert len(match) == 1
        assert match[0]["class_name"] == "NEET Batch 1"

    def test_student_detail_shows_correct_batch(
        self, app, client, teacher_token
    ):
        """Get single student detail; class_name matches the batch."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/coaching", {"class_name": "JEE Main Batch"}, t_tok)
        batch_id = resp.get_json()["id"]

        _, s_id = _make_user(
            app, name="Detail Student", email="detail-s@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )

        resp = _get(client, f"/api/students/{s_id}", t_tok)
        assert resp.status_code == 200
        assert resp.get_json()["class_name"] == "JEE Main Batch"

    def test_update_student_to_different_batch(
        self, app, client, teacher_token
    ):
        """Teacher moves student from batch A to batch B."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        # Create two batches
        r1 = _post_json(client, "/api/coaching", {"class_name": "Batch A"}, t_tok)
        r2 = _post_json(client, "/api/coaching", {"class_name": "Batch B"}, t_tok)
        batch_a = r1.get_json()["id"]
        batch_b = r2.get_json()["id"]

        _, s_id = _make_user(
            app, name="Moving Student", email="move-s@study.com",
            password="pass123", role_name="student", class_id=batch_a,
        )

        # Move from A → B
        resp = _put_json(client, f"/api/students/{s_id}", {"class_id": batch_b}, t_tok)
        assert resp.status_code == 200

        # Verify class changed
        resp = _get(client, f"/api/students/{s_id}", t_tok)
        assert resp.get_json()["class_name"] == "Batch B"

    def test_delete_batch(self, client, teacher_token):
        """Teacher can delete a coaching batch."""
        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/coaching", {"class_name": "Temp Batch"}, t_tok)
        batch_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/coaching/{batch_id}", t_tok)
        assert resp.status_code == 200


# ══════════════════════════════════════════════════════════════════════
# 2. BATCH → SCHEDULE → ASSIGNMENT CONTENT PIPELINE
# ══════════════════════════════════════════════════════════════════════

class TestBatchScheduleAssignmentWorkflow:
    """Admin sets up a batch with schedule entries and assignments; students
    in the batch see the content, others don't."""

    def test_batch_student_sees_schedule_and_assignment(
        self, app, client, teacher_token
    ):
        """Student in batch sees batch schedule entries and batch assignment."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        # Create batch
        resp = _post_json(client, "/api/coaching", {"class_name": "Physics Batch"}, t_tok)
        batch_id = resp.get_json()["id"]

        with app.app_context():
            from models import CoachingClass
            from extensions import db as _db
            batch_name = _db.session.get(CoachingClass, batch_id).class_name

        # Create student in this batch
        s_tok, _ = _make_user(
            app, name="Phys Student", email="phys@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )

        # Create batch-specific schedule entry
        resp = _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "09:00",
            "subject": "Physics", "batch": batch_name,
        }, t_tok)
        assert resp.status_code == 201

        # Create assignment linked to this batch
        resp = _post_json(client, "/api/assignments", {
            "title": "Mechanics Quiz", "level": 2, "class_id": batch_id,
        }, t_tok)
        assert resp.status_code == 201
        assignment_id = resp.get_json()["id"]

        # Add a question with options
        resp = _post_json(client, f"/api/assignments/{assignment_id}/question", {
            "text": "What is Newton's second law?", "marks": 5,
        }, t_tok)
        assert resp.status_code == 201

        # Fetch assignment to get the question id
        resp = _get(client, f"/api/assignments/{assignment_id}", t_tok)
        q_id = resp.get_json()["questions"][0]["id"]

        resp = _post_json(
            client, f"/api/assignments/question/{q_id}/option",
            {"option_text": "F = ma", "is_correct": True}, t_tok,
        )
        assert resp.status_code == 201

        # Student sees schedule
        resp = _get(client, "/api/schedule", s_tok)
        assert resp.status_code == 200
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Physics" in subjects

        # Student sees assignment at level 2
        resp = _get(client, "/api/assignments/level/2", s_tok)
        assert resp.status_code == 200
        titles = {a["title"] for a in resp.get_json()}
        assert "Mechanics Quiz" in titles

    def test_other_batch_student_does_not_see_content(
        self, app, client, teacher_token
    ):
        """Student in a different batch does NOT see another batch's schedule/assignment."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        # Two batches
        r1 = _post_json(client, "/api/coaching", {"class_name": "Chem Batch"}, t_tok)
        r2 = _post_json(client, "/api/coaching", {"class_name": "Bio Batch"}, t_tok)
        chem_id = r1.get_json()["id"]
        bio_id = r2.get_json()["id"]

        with app.app_context():
            from models import CoachingClass
            from extensions import db as _db
            chem_name = _db.session.get(CoachingClass, chem_id).class_name

        # Student in Bio batch
        s_tok, _ = _make_user(
            app, name="Bio Student", email="bio@study.com",
            password="pass123", role_name="student", class_id=bio_id,
        )

        # Create schedule and assignment for Chem batch only
        _post_json(client, "/api/schedule", {
            "day": "Tuesday", "time_start": "10:00",
            "subject": "Organic Chemistry", "batch": chem_name,
        }, t_tok)
        _post_json(client, "/api/assignments", {
            "title": "Chem Only Quiz", "level": 3, "class_id": chem_id,
        }, t_tok)

        # Bio student should NOT see chem schedule
        resp = _get(client, "/api/schedule", s_tok)
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Organic Chemistry" not in subjects

        # Bio student should NOT see chem assignment
        resp = _get(client, "/api/assignments/level/3", s_tok)
        titles = {a["title"] for a in resp.get_json()}
        assert "Chem Only Quiz" not in titles

    def test_global_schedule_visible_to_all(
        self, app, client, teacher_token
    ):
        """Schedule entries with batch='All Batches' are visible to every student."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/coaching", {"class_name": "Any Batch"}, t_tok)
        batch_id = resp.get_json()["id"]

        s_tok, _ = _make_user(
            app, name="Any Student", email="any@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )

        _post_json(client, "/api/schedule", {
            "day": "Wednesday", "time_start": "08:00",
            "subject": "General Assembly", "batch": "All Batches",
        }, t_tok)

        resp = _get(client, "/api/schedule", s_tok)
        subjects = {e["subject"] for e in resp.get_json()}
        assert "General Assembly" in subjects

    def test_assignment_with_full_question_tree(self, client, teacher_token):
        """Create assignment → add question → add multiple options → verify via GET."""
        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/assignments", {
            "title": "Full Tree Quiz", "level": 1,
        }, t_tok)
        a_id = resp.get_json()["id"]

        resp = _post_json(client, f"/api/assignments/{a_id}/question", {
            "text": "What is H2O?", "marks": 2,
        }, t_tok)
        assert resp.status_code == 201

        # Fetch assignment to get the question id
        resp = _get(client, f"/api/assignments/{a_id}", t_tok)
        q_id = resp.get_json()["questions"][0]["id"]

        _post_json(client, f"/api/assignments/question/{q_id}/option",
                    {"option_text": "Water", "is_correct": True}, t_tok)
        _post_json(client, f"/api/assignments/question/{q_id}/option",
                    {"option_text": "Hydrogen", "is_correct": False}, t_tok)

        # Retrieve full assignment
        resp = _get(client, f"/api/assignments/{a_id}", t_tok)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["title"] == "Full Tree Quiz"
        assert len(body["questions"]) == 1
        assert len(body["questions"][0]["options"]) == 2


# ══════════════════════════════════════════════════════════════════════
# 3. FEE COLLECTION PIPELINE
# ══════════════════════════════════════════════════════════════════════

class TestFeeCollectionPipeline:
    """Admin creates fees for multiple students, records payments, checks summary."""

    def test_full_fee_lifecycle_for_two_students(
        self, app, client, teacher_token
    ):
        """Create fees for 2 students; partial pay A, full pay B; check summary."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/coaching", {"class_name": "Fee Batch"}, t_tok)
        batch_id = resp.get_json()["id"]

        _, s1_id = _make_user(
            app, name="Fee Student A", email="fee-a@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )
        _, s2_id = _make_user(
            app, name="Fee Student B", email="fee-b@study.com",
            password="pass123", role_name="student", class_id=batch_id,
        )

        # Create fees
        r1 = _post_json(client, "/api/fees", {
            "student_id": s1_id, "total_amount": 10000.0,
        }, t_tok)
        assert r1.status_code == 201
        fee1_id = r1.get_json()["fee_id"]

        r2 = _post_json(client, "/api/fees", {
            "student_id": s2_id, "total_amount": 5000.0,
        }, t_tok)
        assert r2.status_code == 201
        fee2_id = r2.get_json()["fee_id"]

        # Partial payment for student A
        resp = _post_json(client, f"/api/fees/{fee1_id}/pay", {"amount": 3000.0}, t_tok)
        assert resp.status_code == 201
        assert resp.get_json()["status"] == "partial"

        # Full payment for student B
        resp = _post_json(client, f"/api/fees/{fee2_id}/pay", {"amount": 5000.0}, t_tok)
        assert resp.status_code == 201
        assert resp.get_json()["status"] == "paid"

        # List all fees — should have both
        resp = _get(client, "/api/fees/all", t_tok)
        assert resp.status_code == 200
        fees = resp.get_json()
        assert len(fees) >= 2

        statuses = {f["student_id"]: f["status"] for f in fees}
        assert statuses[s1_id] == "partial"
        assert statuses[s2_id] == "paid"

        # Financial summary
        resp = _get(client, "/api/fees/summary", t_tok)
        assert resp.status_code == 200
        summary = resp.get_json()
        assert summary["total_assigned"] == 15000.0
        assert summary["total_collected"] == 8000.0
        assert summary["total_outstanding"] == 7000.0
        assert summary["paid_records"] == 1
        assert summary["partial_records"] == 1

    def test_fee_detail_includes_payment_history(
        self, app, client, teacher_token
    ):
        """Fee detail shows all individual payments."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        _, s_id = _make_user(
            app, name="Detail Stu", email="det-fee@study.com",
            password="pass123", role_name="student",
        )

        resp = _post_json(client, "/api/fees", {
            "student_id": s_id, "total_amount": 6000.0,
        }, t_tok)
        fee_id = resp.get_json()["fee_id"]

        # Two separate payments
        _post_json(client, f"/api/fees/{fee_id}/pay", {"amount": 2000.0}, t_tok)
        _post_json(client, f"/api/fees/{fee_id}/pay", {"amount": 1000.0}, t_tok)

        # Fee detail
        resp = _get(client, f"/api/fees/{fee_id}", t_tok)
        assert resp.status_code == 200
        body = resp.get_json()
        assert len(body["payments"]) == 2
        amounts = sorted([p["amount"] for p in body["payments"]])
        assert amounts == [1000.0, 2000.0]

    def test_student_sees_own_fees_only(
        self, app, client, teacher_token
    ):
        """Student A cannot see Student B's fees via /fees/my."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        s_tok_a, s_id_a = _make_user(
            app, name="My Fee A", email="myfee-a@study.com",
            password="pass123", role_name="student",
        )
        _, s_id_b = _make_user(
            app, name="My Fee B", email="myfee-b@study.com",
            password="pass123", role_name="student",
        )

        # Create fees for both
        _post_json(client, "/api/fees", {"student_id": s_id_a, "total_amount": 1000.0}, t_tok)
        _post_json(client, "/api/fees", {"student_id": s_id_b, "total_amount": 2000.0}, t_tok)

        # Student A sees only their own fees
        resp = _get(client, "/api/fees/my", s_tok_a)
        assert resp.status_code == 200
        fees = resp.get_json()
        assert len(fees) == 1
        assert fees[0]["student_id"] == s_id_a

    def test_fee_status_filter(self, app, client, teacher_token):
        """GET /api/fees/all?status=unpaid returns only unpaid fees."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        _, s_id = _make_user(
            app, name="Filter Stu", email="filter@study.com",
            password="pass123", role_name="student",
        )
        _post_json(client, "/api/fees", {"student_id": s_id, "total_amount": 500.0}, t_tok)

        resp = client.get(
            "/api/fees/all?status=unpaid",
            headers={"Authorization": f"Bearer {t_tok}"},
        )
        assert resp.status_code == 200
        for f in resp.get_json():
            assert f["status"] == "unpaid"


# ══════════════════════════════════════════════════════════════════════
# 4. ATTENDANCE SESSION LIFECYCLE
# ══════════════════════════════════════════════════════════════════════

class TestAttendanceBatchWorkflow:
    """Admin creates attendance session, student marks via QR, admin views roster."""

    def test_full_attendance_flow(
        self, app, client, teacher_token, student_token, sample_class
    ):
        """Session create → student marks → admin views roster → close."""
        t_tok, _ = teacher_token
        s_tok, s_id = student_token

        # 1. Teacher starts session for sample_class
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, t_tok)
        assert resp.status_code == 201
        body = resp.get_json()
        session_id = body["session_id"]
        otp = body["otp"]
        assert otp is not None

        # 2. Student marks attendance using OTP
        resp = _post_json(client, "/api/attendance/mark", {
            "otp": otp,
            "class_id": sample_class,
        }, s_tok)
        assert resp.status_code == 200

        # 3. Teacher views roster
        resp = _get(client, f"/api/attendance/session/{session_id}", t_tok)
        assert resp.status_code == 200
        roster = resp.get_json()
        assert roster["session_id"] == session_id
        student_ids = [r["student_id"] for r in roster["attendance"]]
        assert s_id in student_ids

        # 4. Teacher closes session
        resp = client.put(
            f"/api/attendance/session/{session_id}/close",
            headers={"Authorization": f"Bearer {t_tok}"},
        )
        assert resp.status_code == 200

    def test_duplicate_attendance_rejected(
        self, app, client, teacher_token, student_token, sample_class
    ):
        """Student cannot mark attendance twice in the same session."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, t_tok)
        otp = resp.get_json()["otp"]

        # First mark — OK
        resp = _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": sample_class}, s_tok)
        assert resp.status_code == 200

        # Second mark — 409 Conflict
        resp = _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": sample_class}, s_tok)
        assert resp.status_code == 409

    def test_teacher_cannot_mark_attendance(
        self, app, client, teacher_token, sample_class
    ):
        """Only students can mark attendance — teacher gets 403."""
        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, t_tok)
        otp = resp.get_json()["otp"]

        resp = _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": sample_class}, t_tok)
        assert resp.status_code == 403

    def test_attendance_stats(
        self, app, client, teacher_token, student_token, sample_class
    ):
        """Stats endpoint returns correct totals after attendance marking."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        # Create session and mark attendance
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, t_tok)
        otp = resp.get_json()["otp"]
        _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": sample_class}, s_tok)

        resp = _get(client, "/api/attendance/stats", t_tok)
        assert resp.status_code == 200
        stats = resp.get_json()
        assert stats["total_sessions"] >= 1
        assert "average_attendance_percent" in stats


# ══════════════════════════════════════════════════════════════════════
# 5. ANNOUNCEMENT + DOUBT COMMUNICATION PIPELINE
# ══════════════════════════════════════════════════════════════════════

class TestAnnouncementDoubtWorkflow:
    """Admin posts announcements and responds to student doubts."""

    def test_batch_and_global_announcement_visibility(
        self, app, client, teacher_token, student_token, sample_class
    ):
        """Student sees global + own-batch announcements, not other-batch."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token
        s_tok, _ = student_token

        # Create another batch
        resp = _post_json(client, "/api/coaching", {"class_name": "Other Ann Batch"}, t_tok)
        other_batch_id = resp.get_json()["id"]

        # Global announcement (no batch_id)
        resp = _post_json(client, "/api/announcements", {
            "title": "School Closed Tomorrow", "body": "Due to weather.",
        }, t_tok)
        assert resp.status_code == 201

        # Batch-specific announcement for student's batch
        resp = _post_json(client, "/api/announcements", {
            "title": "JEE Mock Test on Friday",
            "body": "Prepare well.",
            "batch_id": sample_class,
        }, t_tok)
        assert resp.status_code == 201

        # Other-batch announcement
        resp = _post_json(client, "/api/announcements", {
            "title": "Other Batch Only",
            "body": "Not for you.",
            "batch_id": other_batch_id,
        }, t_tok)
        assert resp.status_code == 201

        # Student should see global + own batch, NOT other batch
        resp = _get(client, "/api/announcements", s_tok)
        assert resp.status_code == 200
        titles = {a["title"] for a in resp.get_json()}
        assert "School Closed Tomorrow" in titles
        assert "JEE Mock Test on Friday" in titles
        assert "Other Batch Only" not in titles

    def test_full_doubt_resolution_flow(
        self, app, client, teacher_token, student_token
    ):
        """Student posts doubt → teacher sees pending → teacher replies → resolved."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        # Student posts a doubt
        resp = _post_json(client, "/api/doubts", {
            "question_text": "How do I balance a redox equation?",
        }, s_tok)
        assert resp.status_code == 201
        doubt_id = resp.get_json()["id"]

        # Teacher sees it in pending list
        resp = _get(client, "/api/doubts/pending", t_tok)
        assert resp.status_code == 200
        pending_ids = [d["id"] for d in resp.get_json()["pending_doubts"]]
        assert doubt_id in pending_ids

        # Teacher replies
        resp = _put_json(client, f"/api/doubts/{doubt_id}/reply", {
            "tutor_reply": "Use the half-reaction method.",
        }, t_tok)
        assert resp.status_code == 200
        assert resp.get_json()["status"] == "resolved"

        # Doubt no longer in pending
        resp = _get(client, "/api/doubts/pending", t_tok)
        pending_ids = [d["id"] for d in resp.get_json()["pending_doubts"]]
        assert doubt_id not in pending_ids

        # Student sees resolved doubt in their list
        resp = _get(client, "/api/doubts/my", s_tok)
        assert resp.status_code == 200
        my = resp.get_json()["my_doubts"]
        match = [d for d in my if d["id"] == doubt_id]
        assert len(match) == 1
        assert match[0]["status"] == "resolved"
        assert match[0]["tutor_reply"] == "Use the half-reaction method."

    def test_delete_announcement(self, client, teacher_token):
        """Teacher creates then deletes an announcement."""
        t_tok, _ = teacher_token

        resp = _post_json(client, "/api/announcements", {
            "title": "Temporary Notice", "body": "Will be removed.",
        }, t_tok)
        ann_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/announcements/{ann_id}", t_tok)
        assert resp.status_code == 200

        # Verify gone
        resp = _get(client, "/api/announcements", t_tok)
        ids = [a["id"] for a in resp.get_json()]
        assert ann_id not in ids

    def test_student_cannot_reply_to_doubt(self, client, student_token):
        """Student cannot use the teacher-only reply endpoint."""
        s_tok, _ = student_token

        # Post a doubt first
        resp = _post_json(client, "/api/doubts", {
            "question_text": "Test question",
        }, s_tok)
        doubt_id = resp.get_json()["id"]

        # Student tries to reply — 403
        resp = _put_json(client, f"/api/doubts/{doubt_id}/reply", {
            "tutor_reply": "Self-reply attempt",
        }, s_tok)
        assert resp.status_code == 403


# ══════════════════════════════════════════════════════════════════════
# 6. STUDENT REASSIGNMENT IMPACT
# ══════════════════════════════════════════════════════════════════════

class TestStudentReassignmentImpact:
    """When a student is moved between batches, verify schedule/fee/
    attendance visibility changes correctly."""

    def test_schedule_visibility_changes_on_reassignment(
        self, app, client, teacher_token
    ):
        """After reassignment, student sees new batch schedule, not old."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        # Create two batches
        r1 = _post_json(client, "/api/coaching", {"class_name": "Alpha"}, t_tok)
        r2 = _post_json(client, "/api/coaching", {"class_name": "Beta"}, t_tok)
        alpha_id = r1.get_json()["id"]
        beta_id = r2.get_json()["id"]

        # Student starts in Alpha
        s_tok, s_id = _make_user(
            app, name="Reassign Stu", email="reassign@study.com",
            password="pass123", role_name="student", class_id=alpha_id,
        )

        # Create batch-specific schedule entries
        _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "09:00",
            "subject": "Alpha Physics", "batch": "Alpha",
        }, t_tok)
        _post_json(client, "/api/schedule", {
            "day": "Monday", "time_start": "09:00",
            "subject": "Beta Chemistry", "batch": "Beta",
        }, t_tok)

        # Before reassignment: sees Alpha, not Beta
        resp = _get(client, "/api/schedule", s_tok)
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Alpha Physics" in subjects
        assert "Beta Chemistry" not in subjects

        # Reassign to Beta
        _put_json(client, f"/api/students/{s_id}", {"class_id": beta_id}, t_tok)

        # After reassignment: sees Beta, not Alpha
        # Need fresh token since class_id changed in DB but token is the same identity
        resp = _get(client, "/api/schedule", s_tok)
        subjects = {e["subject"] for e in resp.get_json()}
        assert "Beta Chemistry" in subjects
        assert "Alpha Physics" not in subjects

    def test_fees_persist_after_reassignment(
        self, app, client, teacher_token
    ):
        """Fee records remain attached to the student regardless of batch change."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        r1 = _post_json(client, "/api/coaching", {"class_name": "Fee Batch Old"}, t_tok)
        r2 = _post_json(client, "/api/coaching", {"class_name": "Fee Batch New"}, t_tok)
        old_id = r1.get_json()["id"]
        new_id = r2.get_json()["id"]

        s_tok, s_id = _make_user(
            app, name="Fee ReaStu", email="fee-rea@study.com",
            password="pass123", role_name="student", class_id=old_id,
        )

        # Create fee while student is in old batch
        resp = _post_json(client, "/api/fees", {
            "student_id": s_id, "total_amount": 7500.0,
        }, t_tok)
        fee_id = resp.get_json()["fee_id"]

        # Record partial payment
        _post_json(client, f"/api/fees/{fee_id}/pay", {"amount": 2500.0}, t_tok)

        # Reassign student
        _put_json(client, f"/api/students/{s_id}", {"class_id": new_id}, t_tok)

        # Fee is still accessible and unchanged
        resp = _get(client, f"/api/fees/{fee_id}", t_tok)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["student_id"] == s_id
        assert body["paid_amount"] == 2500.0
        assert body["status"] == "partial"

        # Student still sees the fee in /fees/my
        resp = _get(client, "/api/fees/my", s_tok)
        assert resp.status_code == 200
        fee_ids = [f["fee_id"] for f in resp.get_json()]
        assert fee_id in fee_ids

    def test_attendance_history_persists_after_reassignment(
        self, app, client, teacher_token
    ):
        """Attendance records persist even after the student changes batch."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        r1 = _post_json(client, "/api/coaching", {"class_name": "Att Old Batch"}, t_tok)
        old_batch_id = r1.get_json()["id"]
        r2 = _post_json(client, "/api/coaching", {"class_name": "Att New Batch"}, t_tok)
        new_batch_id = r2.get_json()["id"]

        s_tok, s_id = _make_user(
            app, name="Att ReaStu", email="att-rea@study.com",
            password="pass123", role_name="student", class_id=old_batch_id,
        )

        # Create attendance session for old batch and mark attendance
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": old_batch_id,
        }, t_tok)
        session_id = resp.get_json()["session_id"]
        otp = resp.get_json()["otp"]

        _post_json(client, "/api/attendance/mark", {"otp": otp, "class_id": old_batch_id}, s_tok)

        # Reassign student to new batch
        _put_json(client, f"/api/students/{s_id}", {"class_id": new_batch_id}, t_tok)

        # Attendance record still visible in the session roster
        resp = _get(client, f"/api/attendance/session/{session_id}", t_tok)
        assert resp.status_code == 200
        student_ids = [r["student_id"] for r in resp.get_json()["attendance"]]
        assert s_id in student_ids

    def test_announcement_visibility_changes_on_reassignment(
        self, app, client, teacher_token
    ):
        """After reassignment, student sees new batch's announcements."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        r1 = _post_json(client, "/api/coaching", {"class_name": "Ann Batch X"}, t_tok)
        r2 = _post_json(client, "/api/coaching", {"class_name": "Ann Batch Y"}, t_tok)
        x_id = r1.get_json()["id"]
        y_id = r2.get_json()["id"]

        s_tok, s_id = _make_user(
            app, name="Ann ReaStu", email="ann-rea@study.com",
            password="pass123", role_name="student", class_id=x_id,
        )

        # Batch-specific announcements
        _post_json(client, "/api/announcements", {
            "title": "X Batch News", "batch_id": x_id,
        }, t_tok)
        _post_json(client, "/api/announcements", {
            "title": "Y Batch News", "batch_id": y_id,
        }, t_tok)

        # Before reassignment: sees X, not Y
        resp = _get(client, "/api/announcements", s_tok)
        titles = {a["title"] for a in resp.get_json()}
        assert "X Batch News" in titles
        assert "Y Batch News" not in titles

        # Reassign to Y
        _put_json(client, f"/api/students/{s_id}", {"class_id": y_id}, t_tok)

        # After reassignment: sees Y, not X
        resp = _get(client, "/api/announcements", s_tok)
        titles = {a["title"] for a in resp.get_json()}
        assert "Y Batch News" in titles
        assert "X Batch News" not in titles
