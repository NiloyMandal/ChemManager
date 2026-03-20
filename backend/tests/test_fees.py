"""Tests for the /api/fees/* endpoints."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


# ── List Students for Fee Tests ─────────────────────────────────────

class TestListStudentsForFee:

    def test_teacher_lists_students(self, client, teacher_token, student_token):
        """Teacher can list students for fee creation — 200."""
        token, _ = teacher_token
        resp = _get(client, "/api/fees/students", token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert isinstance(data, list)
        assert len(data) >= 1

    def test_student_cannot_list_students(self, client, student_token):
        """Student cannot list students — 403."""
        token, _ = student_token
        resp = _get(client, "/api/fees/students", token)
        assert resp.status_code == 403


# ── Create Fee Tests ────────────────────────────────────────────────

class TestCreateFee:

    def test_teacher_creates_fee(self, client, teacher_token, student_token):
        """Teacher can create a fee record for a student — 201."""
        token, _ = teacher_token
        _, student_id = student_token

        resp = _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 5000.0,
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert "fee_id" in body

    def test_student_cannot_create_fee(self, client, student_token):
        """Student cannot create a fee — 403."""
        token, student_id = student_token
        resp = _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 5000.0,
        }, token=token)
        assert resp.status_code == 403

    def test_create_fee_nonexistent_student(self, client, teacher_token):
        """Creating fee for nonexistent student — 404."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/fees", {
            "student_id": 999999,
            "total_amount": 1000.0,
        }, token=token)
        assert resp.status_code == 404


# ── Record Payment Tests ────────────────────────────────────────────

class TestRecordPayment:

    def _create_fee(self, client, teacher_token, student_id, amount=5000.0):
        resp = _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": amount,
        }, token=teacher_token)
        return resp.get_json()["fee_id"]

    def test_partial_payment(self, client, teacher_token, student_token):
        """Partial payment updates status to 'partial' — 201."""
        t_token, _ = teacher_token
        _, student_id = student_token
        fee_id = self._create_fee(client, t_token, student_id)

        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 2000.0,
        }, token=t_token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["status"] == "partial"
        assert body["total_paid"] == 2000.0

    def test_full_payment(self, client, teacher_token, student_token):
        """Full payment updates status to 'paid' — 201."""
        t_token, _ = teacher_token
        _, student_id = student_token
        fee_id = self._create_fee(client, t_token, student_id, amount=1000.0)

        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 1000.0,
        }, token=t_token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert body["status"] == "paid"
        assert body["remaining_amount"] == 0.0

    def test_overpayment_rejected(self, client, teacher_token, student_token):
        """Payment exceeding total is rejected — 400."""
        t_token, _ = teacher_token
        _, student_id = student_token
        fee_id = self._create_fee(client, t_token, student_id, amount=1000.0)

        resp = _post_json(client, f"/api/fees/{fee_id}/pay", {
            "amount": 2000.0,
        }, token=t_token)
        assert resp.status_code == 400

    def test_payment_nonexistent_fee(self, client, teacher_token):
        """Payment on nonexistent fee — 404."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/fees/999999/pay", {
            "amount": 100.0,
        }, token=token)
        assert resp.status_code == 404


# ── Get All Fees Tests ──────────────────────────────────────────────

class TestGetAllFees:

    def test_teacher_gets_all_fees(self, client, teacher_token, student_token):
        """Teacher can list all fees — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 3000.0,
        }, token=t_token)

        resp = _get(client, "/api/fees/all", t_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert isinstance(data, list)
        assert len(data) >= 1

    def test_student_cannot_get_all_fees(self, client, student_token):
        """Student cannot access all fees — 403."""
        token, _ = student_token
        resp = _get(client, "/api/fees/all", token)
        assert resp.status_code == 403


# ── Get Fee Detail Tests ────────────────────────────────────────────

class TestGetFeeDetail:

    def test_teacher_gets_fee_detail(self, client, teacher_token, student_token):
        """Teacher can view fee detail — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        resp = _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 4000.0,
        }, token=t_token)
        fee_id = resp.get_json()["fee_id"]

        resp = _get(client, f"/api/fees/{fee_id}", t_token)
        assert resp.status_code == 200

    def test_student_gets_own_fee(self, client, teacher_token, student_token):
        """Student can view their own fee — 200."""
        t_token, _ = teacher_token
        s_token, student_id = student_token

        resp = _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 2000.0,
        }, token=t_token)
        fee_id = resp.get_json()["fee_id"]

        resp = _get(client, f"/api/fees/{fee_id}", s_token)
        assert resp.status_code == 200

    def test_nonexistent_fee(self, client, teacher_token):
        """Nonexistent fee — 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/fees/999999", token)
        assert resp.status_code == 404


# ── My Fees Tests ───────────────────────────────────────────────────

class TestMyFees:

    def test_student_views_own_fees(self, client, teacher_token, student_token):
        """Student can view own fees — 200."""
        t_token, _ = teacher_token
        s_token, student_id = student_token

        _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 6000.0,
        }, token=t_token)

        resp = _get(client, "/api/fees/my", s_token)
        assert resp.status_code == 200
        data = resp.get_json()
        assert isinstance(data, list)
        assert len(data) >= 1

    def test_teacher_cannot_access_my_fees(self, client, teacher_token):
        """Teacher cannot access /fees/my — 403."""
        token, _ = teacher_token
        resp = _get(client, "/api/fees/my", token)
        assert resp.status_code == 403


# ── Financial Summary Tests ─────────────────────────────────────────

class TestFinancialSummary:

    def test_teacher_gets_summary(self, client, teacher_token, student_token):
        """Teacher can view financial summary — 200."""
        t_token, _ = teacher_token
        _, student_id = student_token

        _post_json(client, "/api/fees", {
            "student_id": student_id,
            "total_amount": 5000.0,
        }, token=t_token)

        resp = _get(client, "/api/fees/summary", t_token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "total_assigned" in body
        assert "total_collected" in body
        assert "total_outstanding" in body

    def test_student_cannot_access_summary(self, client, student_token):
        """Student cannot access financial summary — 403."""
        token, _ = student_token
        resp = _get(client, "/api/fees/summary", token)
        assert resp.status_code == 403
