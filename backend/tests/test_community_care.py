"""RESPONDA Community Care Tests (ASHA Mode, Multi-Condition Protocols, Idempotent Sync & Referrals)."""

import io
import os
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image as PILImage
from sqlmodel import Session

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import CommunityCondition, UrgencyTier, User, UserRole
from app.services.community_protocols import evaluate_community_protocol


@pytest.fixture(scope="module")
def setup_community_db():
    init_db()
    with Session(engine) as db:
        users = [
            (uuid.UUID("77777777-1111-2222-3333-444444444444"), "asha_test@test.local", "ASHA Sunita", UserRole.ASHA),
            (uuid.UUID("77777777-1111-2222-3333-555555555555"), "doc_comm@test.local", "Dr. Community", UserRole.CLINICIAN),
            (uuid.UUID("77777777-1111-2222-3333-666666666666"), "pat_comm@test.local", "Pat Community", UserRole.PATIENT),
        ]
        for uid, email, name, role in users:
            if not db.get(User, uid):
                db.add(User(id=uid, email=email, hashed_password=get_password_hash("password"), display_name=name, role=role))
        db.commit()
    yield


@pytest.fixture(scope="module")
def client(setup_community_db):
    with TestClient(app) as c:
        yield c


def asha_auth():
    return {"Authorization": f"Bearer {create_access_token('77777777-1111-2222-3333-444444444444')}"}


def doc_auth():
    return {"Authorization": f"Bearer {create_access_token('77777777-1111-2222-3333-555555555555')}"}


def pat_auth():
    return {"Authorization": f"Bearer {create_access_token('77777777-1111-2222-3333-666666666666')}"}


def test_protocol_engine_multi_condition():
    t1, _, _ = evaluate_community_protocol(
        CommunityCondition.SKIN,
        {"spreading_redness_fever": True, "pus_or_swelling": False, "duration_days": "< 3 days"},
    )
    assert t1 == UrgencyTier.EMERGENCY

    t2, _, _ = evaluate_community_protocol(
        CommunityCondition.EYE,
        {"sudden_vision_loss_injury": False, "redness_discharge": True, "light_sensitivity": False},
    )
    assert t2 == UrgencyTier.URGENT

    # Incomplete answers must route to MANUAL_REVIEW
    t3, _, _ = evaluate_community_protocol(CommunityCondition.RESPIRATORY, {"cough": True})
    assert t3 == UrgencyTier.MANUAL_REVIEW


def test_asha_idempotent_sync_photo_and_closed_loop_referral(client):
    # Patient cannot access ASHA endpoints
    assert client.get("/api/v1/community/asha/stats", headers=pat_auth()).status_code == 403

    # Register community patient
    p_resp = client.post(
        "/api/v1/community/patients",
        json={"display_name": "Ramesh Kumar", "age_group": "40-64", "village_or_ward": "Ward 4", "consent_granted": True},
        headers=asha_auth(),
    )
    assert p_resp.status_code == 201
    cp_id = p_resp.json()["id"]

    # Idempotent offline sync: send same client_local_id twice
    local_id = f"offline-{uuid.uuid4().hex[:10]}"
    payload = {
        "client_local_id": local_id,
        "community_patient_id": cp_id,
        "condition": "skin",
        "answers": {"spreading_redness_fever": False, "pus_or_swelling": True, "duration_days": "3-7 days"},
        "create_referral": True,
    }
    r1 = client.post("/api/v1/community/assessments", json=payload, headers=asha_auth())
    r2 = client.post("/api/v1/community/assessments", json=payload, headers=asha_auth())
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]
    assert r1.json()["urgency_tier"] == "URGENT"
    a_id = r1.json()["id"]
    ref_id = r1.json()["referral_id"]

    # Attach sanitized photo
    buf = io.BytesIO()
    PILImage.new("RGB", (256, 256), color=(180, 120, 110)).save(buf, format="JPEG")
    buf.seek(0)
    ph_resp = client.post(
        f"/api/v1/community/assessments/{a_id}/photo",
        files={"file": ("wound.jpg", buf, "image/jpeg")},
        headers=asha_auth(),
    )
    assert ph_resp.status_code == 200
    assert ph_resp.json()["has_photo"] is True

    # Unassigned clinician cannot view supporting photo before claiming referral
    assert client.get(f"/api/v1/community/images/{a_id}", headers=doc_auth()).status_code == 403

    # Clinician claims referral, views photo, and records feedback
    assert client.post(f"/api/v1/community/referrals/{ref_id}/claim", headers=doc_auth()).status_code == 200
    assert client.get(f"/api/v1/community/images/{a_id}", headers=doc_auth()).status_code == 200

    upd = client.patch(
        f"/api/v1/community/referrals/{ref_id}",
        json={"status": "FOLLOW_UP_REQUIRED", "clinician_feedback": "Clean dressing at CHC", "follow_up_date": "2026-12-02"},
        headers=doc_auth(),
    )
    assert upd.status_code == 200
    assert upd.json()["status"] == "FOLLOW_UP_REQUIRED"
    assert upd.json()["clinician_feedback"] == "Clean dressing at CHC"
