"""Comprehensive tests for untested and under-tested endpoints.

Covers:
- Attendance: today-schedule, active-session, children-calendar
- Chemicals: CRUD (create, list, delete, duplicate slug)
- Reactions: CRUD (create, list, delete, duplicate reactants)
- Profile: password change (success, wrong password, validation)
- Student Mgmt: list parents
- Parent: children endpoint
- Fee: student self-payment
"""

import json
import pytest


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
# ATTENDANCE: TODAY-SCHEDULE & ACTIVE-SESSION
# ══════════════════════════════════════════════════════════════════════

class TestTodaySchedule:

    def test_teacher_gets_today_schedule(self, client, teacher_token):
        """Teacher can fetch today's schedule — returns 200."""
        token, _ = teacher_token
        resp = _get(client, "/api/attendance/today-schedule", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "schedule" in body
        assert isinstance(body["schedule"], list)

    def test_student_cannot_access_today_schedule(self, client, student_token):
        """Student cannot access today-schedule — 403."""
        token, _ = student_token
        resp = _get(client, "/api/attendance/today-schedule", token)
        assert resp.status_code == 403

    def test_today_schedule_maps_class_ids(self, app, client, teacher_token, sample_class):
        """Schedule entries with matching batch names get class_id mapped."""
        from datetime import datetime, timezone
        from models.schedule import WeeklySchedule
        from models import CoachingClass
        from extensions import db as _db

        token, _ = teacher_token
        today_name = datetime.now(timezone.utc).strftime("%A")

        with app.app_context():
            cc = _db.session.get(CoachingClass, sample_class)
            batch_name = cc.class_name

            schedule = WeeklySchedule(
                day=today_name,
                subject="Chemistry",
                batch=batch_name,
                time_start="10:00",
                time_end="11:00",
                teacher="Dr. Kumar",
            )
            _db.session.add(schedule)
            _db.session.commit()

        resp = _get(client, "/api/attendance/today-schedule", token)
        assert resp.status_code == 200
        entries = resp.get_json()["schedule"]
        chem_entries = [e for e in entries if e["subject"] == "Chemistry"]
        assert len(chem_entries) >= 1
        assert chem_entries[0]["class_id"] == sample_class


class TestActiveSession:

    def test_teacher_gets_active_session_none(self, client, teacher_token):
        """With no active session, returns active_session: null."""
        token, _ = teacher_token
        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["active_session"] is None

    def test_teacher_gets_active_session_after_create(
        self, client, teacher_token, sample_class
    ):
        """After creating a session, active-session returns it."""
        token, _ = teacher_token

        # Create a session
        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, token)
        assert resp.status_code == 201
        session_id = resp.get_json()["session_id"]
        otp = resp.get_json()["otp"]

        # Check active session
        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 200
        active = resp.get_json()["active_session"]
        assert active is not None
        assert active["session_id"] == session_id
        assert active["otp"] == otp
        assert active["class_id"] == sample_class

    def test_student_cannot_access_active_session(self, client, student_token):
        """Student cannot access active-session — 403."""
        token, _ = student_token
        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 403

    def test_no_active_session_after_close(
        self, client, teacher_token, sample_class
    ):
        """After closing a session, active-session returns null."""
        token, _ = teacher_token

        resp = _post_json(client, "/api/attendance/session", {
            "class_id": sample_class,
        }, token)
        session_id = resp.get_json()["session_id"]

        # Close
        client.put(
            f"/api/attendance/session/{session_id}/close",
            headers={"Authorization": f"Bearer {token}"},
        )

        resp = _get(client, "/api/attendance/active-session", token)
        assert resp.status_code == 200
        assert resp.get_json()["active_session"] is None


class TestChildrenCalendar:

    def test_parent_gets_children_calendar(self, client, parent_token):
        """Parent can view children attendance calendar."""
        from datetime import datetime, timezone
        token, _ = parent_token

        now = datetime.now(timezone.utc)
        resp = client.get(
            f"/api/attendance/children-calendar?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 200
        body = resp.get_json()
        assert "children" in body
        assert isinstance(body["children"], list)

    def test_teacher_cannot_access_children_calendar(self, client, teacher_token):
        """Teacher cannot access children-calendar — 403."""
        from datetime import datetime, timezone
        token, _ = teacher_token

        now = datetime.now(timezone.utc)
        resp = client.get(
            f"/api/attendance/children-calendar?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 403

    def test_student_cannot_access_children_calendar(self, client, student_token):
        """Student cannot access children-calendar — 403."""
        from datetime import datetime, timezone
        token, _ = student_token

        now = datetime.now(timezone.utc)
        resp = client.get(
            f"/api/attendance/children-calendar?month={now.month}&year={now.year}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 403


# ══════════════════════════════════════════════════════════════════════
# CHEMICALS CRUD
# ══════════════════════════════════════════════════════════════════════

class TestChemicals:

    def _create_chemical(self, client, token, slug="hcl", name="Hydrochloric Acid"):
        return _post_json(client, "/api/simulation/chemicals", {
            "slug": slug,
            "name": name,
            "chemical_type": "acid",
            "formula": "HCl",
            "state": "liquid",
            "ph_value": 1.0,
        }, token)

    def test_teacher_creates_chemical(self, client, teacher_token):
        """Teacher can create a chemical — 201."""
        token, _ = teacher_token
        resp = self._create_chemical(client, token)
        assert resp.status_code == 201

    def test_student_cannot_create_chemical(self, client, student_token):
        """Student cannot create a chemical — 403."""
        token, _ = student_token
        resp = self._create_chemical(client, token)
        assert resp.status_code == 403

    def test_duplicate_slug_rejected(self, client, teacher_token):
        """Creating a chemical with a duplicate slug returns 400."""
        token, _ = teacher_token
        self._create_chemical(client, token, slug="naoh")
        resp = self._create_chemical(client, token, slug="naoh", name="Sodium Hydroxide Dup")
        assert resp.status_code == 400

    def test_list_chemicals(self, client, teacher_token, student_token):
        """Any authenticated user can list chemicals."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        self._create_chemical(client, t_tok, slug="h2so4", name="Sulfuric Acid")

        resp = _get(client, "/api/simulation/chemicals/all", s_tok)
        assert resp.status_code == 200
        chemicals = resp.get_json()["chemicals"]
        slugs = [c["slug"] for c in chemicals]
        assert "h2so4" in slugs

    def test_delete_chemical(self, client, teacher_token):
        """Teacher can delete a chemical."""
        token, _ = teacher_token
        self._create_chemical(client, token, slug="temp-chem")

        # Get list to find the id
        resp = _get(client, "/api/simulation/chemicals/all", token)
        chem = [c for c in resp.get_json()["chemicals"] if c["slug"] == "temp-chem"][0]

        resp = _delete(client, f"/api/simulation/chemicals/{chem['id']}", token)
        assert resp.status_code == 200

    def test_delete_nonexistent_chemical(self, client, teacher_token):
        """Deleting a non-existent chemical returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/simulation/chemicals/99999", token)
        assert resp.status_code == 404

    def test_student_cannot_delete_chemical(self, client, teacher_token, student_token):
        """Student cannot delete chemicals — 403."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        self._create_chemical(client, t_tok, slug="nodelete")
        resp = _get(client, "/api/simulation/chemicals/all", t_tok)
        chem = [c for c in resp.get_json()["chemicals"] if c["slug"] == "nodelete"][0]

        resp = _delete(client, f"/api/simulation/chemicals/{chem['id']}", s_tok)
        assert resp.status_code == 403


# ══════════════════════════════════════════════════════════════════════
# REACTIONS CRUD
# ══════════════════════════════════════════════════════════════════════

class TestReactions:

    def _create_reaction(self, client, token, slugs=None):
        if slugs is None:
            slugs = ["hcl", "naoh"]
        return _post_json(client, "/api/simulation/reactions", {
            "reactant_slugs": slugs,
            "description": "Neutralization reaction",
            "equation": "HCl + NaOH -> NaCl + H2O",
            "result_color": "colorless",
            "bubbles": False,
            "heat": 1,
        }, token)

    def test_teacher_creates_reaction(self, client, teacher_token):
        """Teacher can create a reaction — 201."""
        token, _ = teacher_token
        resp = self._create_reaction(client, token)
        assert resp.status_code == 201

    def test_student_cannot_create_reaction(self, client, student_token):
        """Student cannot create a reaction — 403."""
        token, _ = student_token
        resp = self._create_reaction(client, token)
        assert resp.status_code == 403

    def test_duplicate_reactants_rejected(self, client, teacher_token):
        """Creating a reaction with same reactant slugs returns 400."""
        token, _ = teacher_token
        self._create_reaction(client, token, slugs=["alpha", "beta"])
        # Same pair reversed should also be rejected (slugs are sorted)
        resp = self._create_reaction(client, token, slugs=["beta", "alpha"])
        assert resp.status_code == 400

    def test_list_reactions(self, client, teacher_token, student_token):
        """Any authenticated user can list reactions."""
        t_tok, _ = teacher_token
        s_tok, _ = student_token

        self._create_reaction(client, t_tok, slugs=["xx", "yy"])

        resp = _get(client, "/api/simulation/reactions/all", s_tok)
        assert resp.status_code == 200
        reactions = resp.get_json()["reactions"]
        assert len(reactions) >= 1

    def test_delete_reaction(self, client, teacher_token):
        """Teacher can delete a reaction."""
        token, _ = teacher_token
        self._create_reaction(client, token, slugs=["del1", "del2"])

        resp = _get(client, "/api/simulation/reactions/all", token)
        rxn = [r for r in resp.get_json()["reactions"] if "del1" in r["reactant_slugs"]][0]

        resp = _delete(client, f"/api/simulation/reactions/{rxn['id']}", token)
        assert resp.status_code == 200

    def test_delete_nonexistent_reaction(self, client, teacher_token):
        """Deleting a non-existent reaction returns 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/simulation/reactions/99999", token)
        assert resp.status_code == 404


# ══════════════════════════════════════════════════════════════════════
# PASSWORD CHANGE
# ══════════════════════════════════════════════════════════════════════

class TestChangePassword:

    def test_teacher_changes_password(self, client, teacher_token):
        """Teacher can change their password — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/profile/password", {
            "current_password": "TeacherPass123",
            "new_password": "NewTeacherPass456",
        }, token)
        assert resp.status_code == 200
        assert "success" in resp.get_json()["message"].lower()

    def test_student_changes_password(self, client, student_token):
        """Student can change their password — 200."""
        token, _ = student_token
        resp = _post_json(client, "/api/profile/password", {
            "current_password": "StudentPass123",
            "new_password": "NewStudentPass456",
        }, token)
        assert resp.status_code == 200

    def test_parent_changes_password(self, client, parent_token):
        """Parent can change their password — 200."""
        token, _ = parent_token
        resp = _post_json(client, "/api/profile/password", {
            "current_password": "ParentPass123",
            "new_password": "NewParentPass456",
        }, token)
        assert resp.status_code == 200

    def test_wrong_current_password(self, client, teacher_token):
        """Wrong current password returns 401."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/profile/password", {
            "current_password": "WrongPassword",
            "new_password": "NewPass123",
        }, token)
        assert resp.status_code == 401

    def test_new_password_too_short(self, client, teacher_token):
        """New password under 6 chars raises ValidationError."""
        from marshmallow import ValidationError as MarshmallowValidationError
        token, _ = teacher_token
        with pytest.raises(MarshmallowValidationError):
            _post_json(client, "/api/profile/password", {
                "current_password": "TeacherPass123",
                "new_password": "abc",
            }, token)

    def test_missing_current_password(self, client, teacher_token):
        """Missing current_password field raises ValidationError."""
        from marshmallow import ValidationError as MarshmallowValidationError
        token, _ = teacher_token
        with pytest.raises(MarshmallowValidationError):
            _post_json(client, "/api/profile/password", {
                "new_password": "NewPass123",
            }, token)

    def test_missing_new_password(self, client, teacher_token):
        """Missing new_password field raises ValidationError."""
        from marshmallow import ValidationError as MarshmallowValidationError
        token, _ = teacher_token
        with pytest.raises(MarshmallowValidationError):
            _post_json(client, "/api/profile/password", {
                "current_password": "TeacherPass123",
            }, token)

    def test_can_login_with_new_password(self, app, client):
        """After changing password, login works with the new one."""
        from backend.tests.conftest import _make_user

        token, _ = _make_user(
            app, name="PW User", email="pwuser@study.com",
            password="OldPass123", role_name="teacher",
        )

        # Change password
        resp = _post_json(client, "/api/profile/password", {
            "current_password": "OldPass123",
            "new_password": "NewPass456",
        }, token)
        assert resp.status_code == 200

        # Login with new password
        resp = client.post(
            "/api/auth/login",
            data=json.dumps({
                "email": "pwuser@study.com",
                "password": "NewPass456",
            }),
            headers={"Content-Type": "application/json"},
        )
        assert resp.status_code == 200
        assert "token" in resp.get_json()

    def test_old_password_fails_after_change(self, app, client):
        """After changing password, login with old password fails."""
        from backend.tests.conftest import _make_user

        token, _ = _make_user(
            app, name="PW User2", email="pwuser2@study.com",
            password="OldPass123", role_name="student",
        )

        _post_json(client, "/api/profile/password", {
            "current_password": "OldPass123",
            "new_password": "NewPass456",
        }, token)

        # Old password should fail
        resp = client.post(
            "/api/auth/login",
            data=json.dumps({"email": "pwuser2@study.com", "password": "OldPass123"}),
            headers={"Content-Type": "application/json"},
        )
        assert resp.status_code == 401


# ══════════════════════════════════════════════════════════════════════
# STUDENT MANAGEMENT: LIST PARENTS
# ══════════════════════════════════════════════════════════════════════

class TestListParents:

    def test_teacher_lists_parents(self, client, teacher_token, parent_token):
        """Teacher can list all parent users."""
        t_tok, _ = teacher_token
        _, parent_id = parent_token

        resp = _get(client, "/api/students/parents", t_tok)
        assert resp.status_code == 200
        parents = resp.get_json()
        assert isinstance(parents, list)
        parent_ids = [p["id"] for p in parents]
        assert parent_id in parent_ids

    def test_student_cannot_list_parents(self, client, student_token):
        """Student cannot list parents — 403."""
        token, _ = student_token
        resp = _get(client, "/api/students/parents", token)
        assert resp.status_code == 403

    def test_parent_cannot_list_parents(self, client, parent_token):
        """Parent cannot list parents — 403."""
        token, _ = parent_token
        resp = _get(client, "/api/students/parents", token)
        assert resp.status_code == 403

    def test_parents_list_has_expected_fields(self, client, teacher_token, parent_token):
        """Parents list includes id, name, email fields."""
        t_tok, _ = teacher_token
        resp = _get(client, "/api/students/parents", t_tok)
        assert resp.status_code == 200
        parents = resp.get_json()
        assert len(parents) >= 1
        p = parents[0]
        assert "id" in p
        assert "name" in p
        assert "email" in p


# ══════════════════════════════════════════════════════════════════════
# PROFILE: PARENT CHILDREN ENDPOINT
# ══════════════════════════════════════════════════════════════════════

class TestParentChildren:

    def test_parent_gets_children(self, client, parent_token, student_token):
        """Parent can list their linked children."""
        p_tok, _ = parent_token
        _, student_id = student_token

        resp = _get(client, "/api/profile/children", p_tok)
        assert resp.status_code == 200
        children = resp.get_json()
        assert isinstance(children, list)
        child_ids = [c["id"] for c in children]
        assert student_id in child_ids

    def test_student_cannot_access_children(self, client, student_token):
        """Student cannot access /children endpoint — 403."""
        token, _ = student_token
        resp = _get(client, "/api/profile/children", token)
        assert resp.status_code == 403

    def test_teacher_cannot_access_children(self, client, teacher_token):
        """Teacher cannot access /children endpoint — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/profile/children", token)
        assert resp.status_code == 403

    def test_parent_with_no_children(self, app, client):
        """Parent with no linked children gets empty list."""
        from backend.tests.conftest import _make_user
        token, _ = _make_user(
            app, name="No Child Parent", email="nochild@study.com",
            password="pass123", role_name="parent",
        )
        resp = _get(client, "/api/profile/children", token)
        assert resp.status_code == 200
        assert resp.get_json() == []


# ══════════════════════════════════════════════════════════════════════
# FEE: STUDENT SELF-PAYMENT
# ══════════════════════════════════════════════════════════════════════

class TestStudentSelfPayment:

    def test_student_pays_own_fee(self, app, client, teacher_token):
        """Student can pay their own fee."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        s_tok, s_id = _make_user(
            app, name="Self Pay Student", email="selfpay@study.com",
            password="pass123", role_name="student",
        )

        # Teacher creates fee
        resp = _post_json(client, "/api/fees", {
            "student_id": s_id, "total_amount": 5000.0,
        }, t_tok)
        assert resp.status_code == 201
        fee_id = resp.get_json()["fee_id"]

        # Student pays their own fee
        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 2000.0,
        }, s_tok)
        assert resp.status_code == 201
        assert resp.get_json()["status"] == "partial"

    def test_student_cannot_pay_other_student_fee(self, app, client, teacher_token):
        """Student cannot pay another student's fee."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token

        s_tok_a, _ = _make_user(
            app, name="Student A", email="feea@study.com",
            password="pass123", role_name="student",
        )
        _, s_id_b = _make_user(
            app, name="Student B", email="feeb@study.com",
            password="pass123", role_name="student",
        )

        # Fee for student B
        resp = _post_json(client, "/api/fees", {
            "student_id": s_id_b, "total_amount": 3000.0,
        }, t_tok)
        fee_id = resp.get_json()["fee_id"]

        # Student A tries to pay student B's fee — should fail
        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 1000.0,
        }, s_tok_a)
        assert resp.status_code == 403

    def test_student_full_payment_marks_paid(self, app, client, teacher_token):
        """Paying exact amount marks the fee as 'paid'."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token
        s_tok, s_id = _make_user(
            app, name="Full Pay Stu", email="fullpay@study.com",
            password="pass123", role_name="student",
        )

        resp = _post_json(client, "/api/fees", {
            "student_id": s_id, "total_amount": 2000.0,
        }, t_tok)
        fee_id = resp.get_json()["fee_id"]

        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 2000.0,
        }, s_tok)
        assert resp.status_code == 201
        assert resp.get_json()["status"] == "paid"

    def test_overpayment_rejected(self, app, client, teacher_token):
        """Paying more than remaining amount is rejected."""
        from backend.tests.conftest import _make_user

        t_tok, _ = teacher_token
        s_tok, s_id = _make_user(
            app, name="Over Pay", email="overpay@study.com",
            password="pass123", role_name="student",
        )

        resp = _post_json(client, "/api/fees", {
            "student_id": s_id, "total_amount": 1000.0,
        }, t_tok)
        fee_id = resp.get_json()["fee_id"]

        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 1500.0,
        }, s_tok)
        assert resp.status_code == 400


# ══════════════════════════════════════════════════════════════════════
# DOUBT: FULL LIFECYCLE
# ══════════════════════════════════════════════════════════════════════

class TestDoubtLifecycle:

    def test_student_posts_and_teacher_replies(self, client, student_token, teacher_token):
        """Student posts doubt, teacher sees it in pending, replies, student sees reply."""
        s_tok, _ = student_token
        t_tok, _ = teacher_token

        # Student posts doubt
        resp = _post_json(client, "/api/doubts", {
            "question_text": "What is molar mass?",
        }, s_tok)
        assert resp.status_code == 201
        doubt_id = resp.get_json()["id"]

        # Teacher sees it in pending
        resp = _get(client, "/api/doubts/pending", t_tok)
        assert resp.status_code == 200
        pending = resp.get_json()["pending_doubts"]
        pending_ids = [d["id"] for d in pending]
        assert doubt_id in pending_ids

        # Teacher replies
        resp = _put_json(client, f"/api/doubts/{doubt_id}/reply", {
            "tutor_reply": "Molar mass is the mass of one mole of a substance.",
        }, t_tok)
        assert resp.status_code == 200

        # Student sees the reply
        resp = _get(client, "/api/doubts/my", s_tok)
        assert resp.status_code == 200
        my_doubts = resp.get_json()["my_doubts"]
        replied = [d for d in my_doubts if d["id"] == doubt_id]
        assert len(replied) == 1
        assert replied[0]["tutor_reply"] is not None
        assert replied[0]["status"] == "resolved"


# ══════════════════════════════════════════════════════════════════════
# MEETING: LIFECYCLE EDGE CASES
# ══════════════════════════════════════════════════════════════════════

class TestMeetingEdgeCases:

    def test_complete_nonexistent_meeting(self, client, teacher_token):
        """Completing a non-existent meeting returns 404."""
        token, _ = teacher_token
        resp = client.put(
            "/api/meetings/99999/complete",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 404

    def test_cancel_nonexistent_meeting(self, client, teacher_token):
        """Cancelling a non-existent meeting returns 404."""
        token, _ = teacher_token
        resp = client.put(
            "/api/meetings/99999/cancel",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert resp.status_code == 404
