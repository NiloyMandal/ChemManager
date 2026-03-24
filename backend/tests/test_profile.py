"""Tests for the /api/profile/* endpoints."""

import json
import base64
import pytest


def _post_json(client, url, data, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return client.post(url, data=json.dumps(data), headers=headers)


def _put_json(client, url, data, token):
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    return client.put(url, data=json.dumps(data), headers=headers)


def _get(client, url, token):
    return client.get(url, headers={"Authorization": f"Bearer {token}"})


def _delete(client, url, token):
    return client.delete(url, headers={"Authorization": f"Bearer {token}"})


# Minimal valid 1x1 red PNG (68 bytes)
_TINY_PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4"
    "nGP4z8BQDwAEgAF/pooBPQAAAABJRU5ErkJggg=="
)
_VALID_PNG_DATA_URL = "data:image/png;base64," + base64.b64encode(_TINY_PNG_BYTES).decode()


# ── Get Profile Tests ───────────────────────────────────────────────

class TestGetProfile:

    def test_get_own_profile(self, client, teacher_token):
        """User can get their own profile — 200."""
        token, _ = teacher_token
        resp = _get(client, "/api/profile/", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "name" in body
        assert "email" in body

    def test_student_profile_has_class(self, client, student_token):
        """Student profile includes class info — 200."""
        token, _ = student_token
        resp = _get(client, "/api/profile/", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "class_id" in body


# ── Update Profile Tests ────────────────────────────────────────────

class TestUpdateProfile:

    def test_update_name(self, client, teacher_token):
        """User can update their name — 200."""
        token, _ = teacher_token
        resp = _put_json(client, "/api/profile/", {
            "name": "Updated Teacher Name",
        }, token)
        assert resp.status_code == 200

        resp = _get(client, "/api/profile/", token)
        assert resp.get_json()["name"] == "Updated Teacher Name"

    def test_update_bio(self, client, student_token):
        """User can update their bio — 200."""
        token, _ = student_token
        resp = _put_json(client, "/api/profile/", {
            "bio": "Chemistry enthusiast!",
        }, token)
        assert resp.status_code == 200

        resp = _get(client, "/api/profile/", token)
        assert resp.get_json()["bio"] == "Chemistry enthusiast!"

    def test_update_phone(self, client, student_token):
        """User can update their phone number — 200."""
        token, _ = student_token
        resp = _put_json(client, "/api/profile/", {
            "phone": "9876543210",
        }, token)
        assert resp.status_code == 200

        resp = _get(client, "/api/profile/", token)
        assert resp.get_json()["phone"] == "9876543210"

    def test_profile_includes_created_at(self, client, teacher_token):
        """Profile response includes created_at timestamp."""
        token, _ = teacher_token
        resp = _get(client, "/api/profile/", token)
        assert resp.status_code == 200
        body = resp.get_json()
        assert "created_at" in body
        assert body["created_at"] is not None


# ── Profile Picture Tests ───────────────────────────────────────────

class TestProfilePicture:

    def test_upload_valid_picture(self, client, teacher_token):
        """User can upload a valid base64 PNG — 200."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/profile/picture", {
            "picture": _VALID_PNG_DATA_URL,
        }, token=token)
        assert resp.status_code == 200

    def test_upload_invalid_mime(self, client, teacher_token):
        """Uploading non-image MIME type fails — 400."""
        token, _ = teacher_token
        fake_data_url = "data:application/pdf;base64," + base64.b64encode(b"fakepdf").decode()
        resp = _post_json(client, "/api/profile/picture", {
            "picture": fake_data_url,
        }, token=token)
        assert resp.status_code == 400

    def test_upload_missing_picture(self, client, teacher_token):
        """Upload without picture field — 400."""
        token, _ = teacher_token
        resp = _post_json(client, "/api/profile/picture", {}, token=token)
        assert resp.status_code == 400

    def test_delete_picture(self, client, teacher_token):
        """User can delete their profile picture — 200."""
        token, _ = teacher_token
        # Upload first
        _post_json(client, "/api/profile/picture", {
            "picture": _VALID_PNG_DATA_URL,
        }, token=token)

        resp = _delete(client, "/api/profile/picture", token)
        assert resp.status_code == 200

        # Verify it's gone
        resp = _get(client, "/api/profile/", token)
        assert resp.get_json()["profile_picture_url"] is None
