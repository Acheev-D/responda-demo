"""RESPONDA MindSpace Wellness & Privacy Tests (Phase 7)."""

import os
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import User, UserRole


@pytest.fixture(scope="module")
def setup_mindspace_db():
    init_db()
    with Session(engine) as db:
        users = [
            (uuid.UUID("cccccccc-1111-1111-1111-111111111111"), "mind_pat@test.local", "MindSpace Patient", UserRole.PATIENT),
            (uuid.UUID("cccccccc-2222-2222-2222-222222222222"), "mind_doc@test.local", "Dr. MindSpace", UserRole.CLINICIAN),
        ]
        for uid, email, name, role in users:
            if not db.get(User, uid):
                db.add(
                    User(
                        id=uid,
                        email=email,
                        hashed_password=get_password_hash("password"),
                        display_name=name,
                        role=role,
                    )
                )
        db.commit()
    yield


@pytest.fixture(scope="module")
def client(setup_mindspace_db):
    with TestClient(app) as c:
        yield c


def pat_auth():
    return {"Authorization": f"Bearer {create_access_token('cccccccc-1111-1111-1111-111111111111')}"}


def doc_auth():
    return {"Authorization": f"Bearer {create_access_token('cccccccc-2222-2222-2222-222222222222')}"}


def test_mood_checkin_private_by_default_and_explicit_share(client):
    # Ensure patient has active respiratory consent and an assigned case with this clinician
    client.post("/api/v1/consents", json={"scope": "respiratory"}, headers=pat_auth())
    c_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "cough": True}, "emergency_flags": []},
        headers=pat_auth(),
    )
    assert c_resp.status_code == 201
    case_id = c_resp.json()["id"]
    assert client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=doc_auth()).status_code == 200

    # Create mood check-in (default shared=False)
    resp = client.post(
        "/api/v1/wellness",
        json={"mood_score": 3, "emotions": ["Calm", "Tired"], "note": "Private reflection"},
        headers=pat_auth(),
    )
    assert resp.status_code == 201
    entry = resp.json()
    assert entry["shared"] is False
    entry_id = entry["id"]

    # Clinician cannot see private entry
    doc_view = client.get(
        "/api/v1/wellness/patient/cccccccc-1111-1111-1111-111111111111",
        headers=doc_auth(),
    )
    assert doc_view.status_code == 200
    assert all(e["id"] != entry_id for e in doc_view.json())

    # Patient explicitly shares entry
    share_resp = client.patch(
        f"/api/v1/wellness/{entry_id}/share",
        json={"shared": True},
        headers=pat_auth(),
    )
    assert share_resp.status_code == 200
    assert share_resp.json()["shared"] is True

    # Now clinician sees only the shared entry
    doc_view_after = client.get(
        "/api/v1/wellness/patient/cccccccc-1111-1111-1111-111111111111",
        headers=doc_auth(),
    )
    assert any(e["id"] == entry_id for e in doc_view_after.json())

    # Patient history returns entries for trend chart
    hist = client.get("/api/v1/wellness/history", headers=pat_auth())
    assert hist.status_code == 200
    assert len(hist.json()) >= 1
