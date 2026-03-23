"""Tests for the /api/models/* endpoints."""

import json
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


# ── Upload Model Tests ──────────────────────────────────────────────

class TestUploadModel:

    def test_teacher_uploads_model(self, client, teacher_token):
        """Teacher can upload a 3D model — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/models", {
            "name": "Water Molecule",
            "molecule_name": "H2O",
            "model_type": "ball-stick",
            "file_url": "https://example.com/models/water.glb",
            "description": "Water molecule 3D model",
        }, token=token)
        assert resp.status_code == 201
        body = resp.get_json()
        assert "id" in body

    def test_student_cannot_upload(self, client, student_token):
        """Student cannot upload a model — 403."""
        token, _ = student_token
        resp = _post_json(client, "/api/models", {
            "name": "Forbidden",
            "file_url": "https://example.com/models/test.glb",
        }, token=token)
        assert resp.status_code == 403


# ── List Models Tests ───────────────────────────────────────────────

class TestListModels:

    def test_list_models(self, client, teacher_token):
        """Both roles can list models — 200."""
        token, _ = teacher_token
        _post_json(client, "/api/models", {
            "name": "Methane",
            "file_url": "https://example.com/models/ch4.glb",
        }, token=token)

        resp = _get(client, "/api/models/all", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "models" in body
        assert len(body["models"]) >= 1

    def test_student_can_list(self, client, teacher_token, student_token):
        """Student can also list models — 200."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        _post_json(client, "/api/models", {
            "name": "Ethanol",
            "file_url": "https://example.com/models/ethanol.glb",
        }, token=t_token)

        resp = _get(client, "/api/models/all", s_token)
        assert resp.status_code == 200


# ── Get Single Model Tests ──────────────────────────────────────────

class TestGetModel:

    def test_get_existing_model(self, client, teacher_token):
        """Get a model by ID — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/models", {
            "name": "Benzene",
            "molecule_name": "C6H6",
            "file_url": "https://example.com/models/benzene.glb",
        }, token=token)
        model_id = resp.get_json()["id"]

        resp = _get(client, f"/api/models/{model_id}", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["name"] == "Benzene"

    def test_get_nonexistent_model(self, client, teacher_token):
        """Get nonexistent model — 404."""
        token, _ = teacher_token
        resp = _get(client, "/api/models/999999", token)
        assert resp.status_code == 404


# ── Delete Model Tests ──────────────────────────────────────────────

class TestDeleteModel:

    def test_teacher_deletes_model(self, client, teacher_token):
        """Teacher can delete a model — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/models", {
            "name": "To Delete",
            "file_url": "https://example.com/models/delete.glb",
        }, token=token)
        model_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/models/{model_id}", token)
        assert resp.status_code == 200

    def test_student_cannot_delete(self, client, teacher_token, student_token):
        """Student cannot delete a model — 403."""
        t_token, _ = teacher_token
        s_token, _ = student_token

        resp = _post_json(client, "/api/models", {
            "name": "No Delete",
            "file_url": "https://example.com/models/nodelete.glb",
        }, token=t_token)
        model_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/models/{model_id}", s_token)
        assert resp.status_code == 403

    def test_delete_nonexistent(self, client, teacher_token):
        """Deleting nonexistent model — 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/models/999999", token)
        assert resp.status_code == 404
