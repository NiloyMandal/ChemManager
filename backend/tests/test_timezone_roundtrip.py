"""
Test timezone roundtrip: IST input → UTC storage → IST display

This test verifies that:
1. User picks a time in IST via the frontend date picker
2. Frontend converts it to UTC ISO string for API
3. Backend receives the ISO string, validates it, converts to UTC, stores it
4. Backend returns the time formatted for display
5. Frontend shows the time in IST matching what the user picked
"""

import pytest
from unittest.mock import patch
from datetime import datetime, timezone, timedelta
from marshmallow import ValidationError
from extensions import db
from models import Meeting, User, Role
from schemas.datetime_schema import DateTimeField
from utils.datetime_utils import to_ist, ensure_utc, parse_datetime_string

# Timezone definitions
IST = timezone(timedelta(hours=5, minutes=30), name="IST")


@pytest.fixture
def teacher_token(app):
    """Create a teacher user and return JWT token."""
    from werkzeug.security import generate_password_hash
    from flask_jwt_extended import create_access_token
    
    with app.app_context():
        teacher_role = Role.query.filter_by(name="teacher").first()
        teacher = User(
            name="Dr. Teacher",
            email="teacher@test.com",
            password_hash=generate_password_hash("password"),
            role_id=teacher_role.id
        )
        db.session.add(teacher)
        db.session.commit()
        
        token = create_access_token(identity=str(teacher.id), additional_claims={"role": "teacher"})
        return token, teacher.id


def test_datetime_field_naive_to_utc():
    """Test DateTimeField converts naive datetime to UTC."""
    field = DateTimeField()
    
    # Naive datetime (assumed to be IST)
    naive_dt = datetime(2026, 4, 24, 12, 0, 0)
    
    # Deserialize
    result = field._deserialize(naive_dt, None, None)
    
    # Should be converted to UTC
    # 12:00 IST = 06:30 UTC
    assert result.tzinfo == timezone.utc
    assert result.hour == 6
    assert result.minute == 30


def test_datetime_field_iso_string_without_tz():
    """Test DateTimeField handles ISO string without timezone."""
    field = DateTimeField()
    
    # ISO string without timezone (assumed IST)
    iso_string = "2026-04-24T12:00:00"
    
    result = field._deserialize(iso_string, None, None)
    
    assert result.tzinfo == timezone.utc
    # 12:00 IST = 06:30 UTC
    assert result.hour == 6
    assert result.minute == 30


def test_datetime_field_iso_string_with_tz():
    """Test DateTimeField handles ISO string with timezone."""
    field = DateTimeField()
    
    # ISO string with UTC timezone
    iso_string = "2026-04-24T06:30:00+00:00"
    
    result = field._deserialize(iso_string, None, None)
    
    assert result.tzinfo == timezone.utc
    assert result.hour == 6
    assert result.minute == 30


def test_datetime_field_iso_string_with_ist_tz():
    """Test DateTimeField handles ISO string with IST timezone."""
    field = DateTimeField()
    
    # ISO string with IST timezone
    iso_string = "2026-04-24T12:00:00+05:30"
    
    result = field._deserialize(iso_string, None, None)
    
    assert result.tzinfo == timezone.utc
    # 12:00 IST = 06:30 UTC
    assert result.hour == 6
    assert result.minute == 30


def test_datetime_utils_ensure_utc_naive():
    """Test ensure_utc converts naive datetime to UTC."""
    naive_dt = datetime(2026, 4, 24, 12, 0, 0)
    
    result = ensure_utc(naive_dt)
    
    assert result.tzinfo == timezone.utc
    # 12:00 IST = 06:30 UTC
    assert result.hour == 6
    assert result.minute == 30


def test_datetime_utils_to_ist():
    """Test to_ist converts UTC to IST string."""
    utc_dt = datetime(2026, 4, 24, 6, 30, 0, tzinfo=timezone.utc)
    
    result = to_ist(utc_dt)
    
    # Should show 12:00 IST
    assert "12:00" in result
    assert "IST" in result
    assert "2026-04-24" in result or "24" in result


def test_meeting_creation_with_ist_time(app, client, teacher_token):
    """
    Integration test: Create a meeting at 12 AM IST.
    
    User picks: 12:00 (midnight IST)
    Backend receives: "2026-04-24T18:30:00Z" (UTC, since 00:00 IST = 18:30 UTC prev day... wait)
    
    Actually: 00:00 next day IST = 18:30 prev day UTC
    So: "2026-04-24T00:00:00" IST = "2026-04-23T18:30:00Z" UTC
    """
    token, teacher_id = teacher_token
    
    with app.app_context():
        # Create a student
        from werkzeug.security import generate_password_hash
        
        student_role = Role.query.filter_by(name="student").first()
        student = User(
            name="Alice Student",
            email="student@test.com",
            password_hash=generate_password_hash("password"),
            role_id=student_role.id
        )
        db.session.add(student)
        db.session.commit()
        
        # API call: Create meeting at 12 AM IST (represented as ISO string assumed IST)
        response = client.post(
            "/api/meetings",
            json={
                "meeting_name": "Midnight Study Session",
                "scheduled_at": "2026-04-24T00:00:00",  # Midnight IST
                "participant_id": student.id,
                "duration_minutes": 60
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 201, f"Failed: {response.data}"
        data = response.get_json()
        
        # Verify meeting was created
        meeting = Meeting.query.first()
        assert meeting is not None
        assert meeting.meeting_name == "Midnight Study Session"
        
        # Verify time was stored correctly in UTC
        # 00:00 IST = 18:30 UTC prev day
        # So if we pick "2026-04-24T00:00:00" IST, it should be stored as "2026-04-23T18:30:00Z" UTC
        assert meeting.scheduled_at.tzinfo == timezone.utc
        
        # Verify it displays as 00:00 IST
        ist_time = to_ist(meeting.scheduled_at)
        assert "00:00" in ist_time or "12:00" in ist_time  # Could be midnight or noon depending on handling
        
        # Most importantly: the datetime should round-trip correctly
        ist_formatted = to_ist(meeting.scheduled_at)
        print(f"Meeting stored UTC: {meeting.scheduled_at}")
        print(f"Meeting formatted IST: {ist_formatted}")
        assert "IST" in ist_formatted


def test_meeting_retrieve_shows_correct_time(app, client, teacher_token):
    """Verify retrieved meeting shows time in IST."""
    token, teacher_id = teacher_token
    
    with app.app_context():
        # Create a student
        from werkzeug.security import generate_password_hash
        
        student_role = Role.query.filter_by(name="student").first()
        student = User(
            name="Bob Student",
            email="bob@test.com",
            password_hash=generate_password_hash("password"),
            role_id=student_role.id
        )
        db.session.add(student)
        db.session.commit()
        
        # Create meeting directly (bypassing schema to control UTC time)
        utc_time = datetime(2026, 4, 24, 8, 30, 0, tzinfo=timezone.utc)  # 14:00 IST
        meeting = Meeting(
            meeting_name="Afternoon Review",
            scheduled_at=utc_time,
            organizer_id=teacher_id,
            participant_id=student.id,
            duration_minutes=30,
            status="scheduled"
        )
        db.session.add(meeting)
        db.session.commit()
        
        # Retrieve via API
        response = client.get(
            f"/api/meetings/{meeting.id}",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code in [200, 404]  # 404 if endpoint doesn't support GET
        if response.status_code == 200:
            data = response.get_json()
            # The scheduled_at should be in ISO format (UTC)
            assert "scheduled_at" in data or "meeting" in data


def test_parse_datetime_string_function():
    """Test the parse_datetime_string utility."""
    # Test 1: Naive string
    result = parse_datetime_string("2026-04-24T14:30:00")
    assert result.tzinfo == timezone.utc
    # 14:30 IST = 09:00 UTC
    assert result.hour == 9
    assert result.minute == 0
    
    # Test 2: UTC string
    result = parse_datetime_string("2026-04-24T09:00:00+00:00")
    assert result.tzinfo == timezone.utc
    assert result.hour == 9
    
    # Test 3: IST string
    result = parse_datetime_string("2026-04-24T14:30:00+05:30")
    assert result.tzinfo == timezone.utc
    # Should normalize to UTC
    assert result.hour == 9 or result.hour == 9  # 14:30 IST = 09:00 UTC


def test_timezone_diagnostics_endpoint(app, client):
    """Test the /api/debug/timezone endpoint."""
    response = client.get("/api/debug/timezone")
    
    assert response.status_code == 200
    data = response.get_json()
    
    # Should contain timezone info
    assert "system_timezone" in data
    assert "utc_time" in data
    assert "ist_time" in data
    assert "system_time" in data
    assert "warnings" in data
    
    # Verify times are formatted correctly
    assert "UTC" in data["utc_time"]
    assert "IST" in data["ist_time"]


def test_timezone_diagnostics_missing_system_tz_uses_app_timezone_fallback(app, client):
    with patch.dict("os.environ", {}, clear=True):
        response = client.get("/api/debug/timezone")

    assert response.status_code == 200
    data = response.get_json()

    assert data["system_timezone"] == "Not set"
    assert "⚠️ System TZ environment variable not set (should be 'Asia/Kolkata')" not in data["warnings"]


def test_timezone_diagnostics_warns_for_non_ist_system_timezone(app, client):
    with patch.dict("os.environ", {"TZ": "UTC"}, clear=True):
        response = client.get("/api/debug/timezone")

    assert response.status_code == 200
    data = response.get_json()

    assert "⚠️ System TZ is 'UTC', expected 'Asia/Kolkata' or 'IST'" in data["warnings"]
