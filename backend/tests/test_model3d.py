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


SAMPLE_ATOMS = [
    {"elem": "O", "pos": [0, 0, 0]},
    {"elem": "H", "pos": [0.75, -0.47, 0]},
    {"elem": "H", "pos": [-0.75, -0.47, 0]},
]
SAMPLE_BONDS = [[0, 1], [0, 2]]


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

    def test_teacher_uploads_with_geometry(self, client, teacher_token):
        """Teacher can upload a model with atoms/bonds geometry — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/models", {
            "name": "Water",
            "molecule_name": "Water",
            "formula": "H₂O",
            "model_type": "ball-stick",
            "atoms_data": SAMPLE_ATOMS,
            "bonds_data": SAMPLE_BONDS,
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
            "formula": "CH₄",
            "atoms_data": [{"elem": "C", "pos": [0, 0, 0]}],
            "bonds_data": [],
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
            "atoms_data": [{"elem": "C", "pos": [0, 0, 0]}],
            "bonds_data": [],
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
            "formula": "C₆H₆",
            "atoms_data": SAMPLE_ATOMS,
            "bonds_data": SAMPLE_BONDS,
        }, token=token)
        model_id = resp.get_json()["id"]

        resp = _get(client, f"/api/models/{model_id}", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert body["name"] == "Benzene"
        assert body["formula"] == "C₆H₆"
        assert len(body["atoms_data"]) == 3
        assert len(body["bonds_data"]) == 2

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
            "atoms_data": SAMPLE_ATOMS,
            "bonds_data": SAMPLE_BONDS,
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
            "atoms_data": SAMPLE_ATOMS,
            "bonds_data": SAMPLE_BONDS,
        }, token=t_token)
        model_id = resp.get_json()["id"]

        resp = _delete(client, f"/api/models/{model_id}", s_token)
        assert resp.status_code == 403

    def test_delete_nonexistent(self, client, teacher_token):
        """Deleting nonexistent model — 404."""
        token, _ = teacher_token
        resp = _delete(client, "/api/models/999999", token)
        assert resp.status_code == 404


# ── Geometry Data Tests ─────────────────────────────────────────────

class TestGeometryData:

    def test_upload_without_file_url(self, client, teacher_token):
        """Model can be created with only geometry data, no file_url — 201."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/models", {
            "name": "Ammonia",
            "formula": "NH₃",
            "atoms_data": [
                {"elem": "N", "pos": [0, 0.2, 0]},
                {"elem": "H", "pos": [0.94, -0.4, 0]},
                {"elem": "H", "pos": [-0.47, -0.4, 0.81]},
                {"elem": "H", "pos": [-0.47, -0.4, -0.81]},
            ],
            "bonds_data": [[0, 1], [0, 2], [0, 3]],
        }, token=token)
        assert resp.status_code == 201

    def test_geometry_persists_on_get(self, client, teacher_token):
        """Atoms/bonds data is correctly stored and returned."""
        token, _ = teacher_token
        atoms = [{"elem": "C", "pos": [0, 0, 0]}, {"elem": "O", "pos": [1.16, 0, 0]}]
        bonds = [[0, 1]]
        resp = _post_json(client, "/api/models", {
            "name": "CO",
            "formula": "CO",
            "atoms_data": atoms,
            "bonds_data": bonds,
        }, token=token)
        model_id = resp.get_json()["id"]

        resp = _get(client, f"/api/models/{model_id}", token)
        body = resp.get_json()
        assert body["atoms_data"] == atoms
        assert body["bonds_data"] == bonds
        assert body["formula"] == "CO"

    def test_list_returns_geometry(self, client, teacher_token):
        """List endpoint returns geometry data for each model."""
        token, _ = teacher_token
        _post_json(client, "/api/models", {
            "name": "H2",
            "atoms_data": [{"elem": "H", "pos": [0, 0, 0]}, {"elem": "H", "pos": [0.74, 0, 0]}],
            "bonds_data": [[0, 1]],
        }, token=token)

        resp = _get(client, "/api/models/all", token)
        body = resp.get_json()
        model = next(m for m in body["models"] if m["name"] == "H2")
        assert model["atoms_data"] is not None
        assert model["bonds_data"] is not None
