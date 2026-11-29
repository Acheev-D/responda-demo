"""RESPONDA Referrals & Health Journey Tests (Phase 6)."""

import os
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import Consent, ConsentScope, ConsentStatus, User, UserRole


@pytest.fixture(scope="module")
def setup_ref_db():
    init_db()
    with Session(engine) as db:
        users = [
            (uuid.UUID("aaaaaaaa-1111-1111-1111-111111111111"), "ref_pat1@test.local", "Ref Patient 1", UserRole.PATIENT),
            (uuid.UUID("aaaaaaaa-2222-2222-2222-222222222222"), "ref_pat2@test.local", "Ref Patient 2", UserRole.PATIENT),
            (uuid.UUID("bbbbbbbb-1111-1111-1111-111111111111"), "ref_doc@test.local", "Dr. Referral", UserRole.CLINICIAN),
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

        p1 = uuid.UUID("aaaaaaaa-1111-1111-1111-111111111111")
        stmt = select(Consent).where(Consent.patient_id == p1).where(Consent.scope == ConsentScope.RESPIRATORY)
        if not db.exec(stmt).first():
            db.add(
                Consent(
                    patient_id=p1,
                    scope=ConsentScope.RESPIRATORY,
                    consent_status=ConsentStatus.GRANTED,
                )
            )
            db.commit()
    yield


@pytest.fixture(scope="module")
def client(setup_ref_db):
    with TestClient(app) as c:
        yield c


def p1_auth():
    return {"Authorization": f"Bearer {create_access_token('aaaaaaaa-1111-1111-1111-111111111111')}"}


def p2_auth():
    return {"Authorization": f"Bearer {create_access_token('aaaaaaaa-2222-2222-2222-222222222222')}"}


def doc_auth():
    return {"Authorization": f"Bearer {create_access_token('bbbbbbbb-1111-1111-1111-111111111111')}"}


def test_referral_lifecycle_and_health_journey(client):
    # 1. Patient 1 creates case
    c_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "cough": True, "breathing_difficulty": "Mild"}, "emergency_flags": []},
        headers=p1_auth(),
    )
    assert c_resp.status_code == 201
    case_id = c_resp.json()["id"]

    # 2. Clinician assigns case then creates referral
    assert client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=doc_auth()).status_code == 200
    ref_resp = client.post(
        f"/api/v1/cases/{case_id}/referrals",
        json={"destination": "City Chest & Pulmonology Clinic", "note": "Schedule spirometry and chest exam"},
        headers=doc_auth(),
    )
    assert ref_resp.status_code == 201
    ref_data = ref_resp.json()
    ref_id = ref_data["id"]
    assert ref_data["status"] == "SUBMITTED"
    assert len(ref_data["events"]) == 1

    # 3. Clinician updates referral status -> APPOINTMENT_SCHEDULED
    upd_resp = client.patch(
        f"/api/v1/referrals/{ref_id}",
        json={"status": "APPOINTMENT_SCHEDULED", "note": "Appointment confirmed for Tuesday 10:00 AM"},
        headers=doc_auth(),
    )
    assert upd_resp.status_code == 200
    assert upd_resp.json()["status"] == "APPOINTMENT_SCHEDULED"
    assert len(upd_resp.json()["events"]) == 2

    # 4. Patient 2 cannot read Patient 1's referral -> 403
    cross_resp = client.get(f"/api/v1/referrals/{ref_id}", headers=p2_auth())
    assert cross_resp.status_code == 403

    # 5. Patient 1 sees referral + Health Journey events (and ZERO scores)
    p1_refs = client.get("/api/v1/referrals", headers=p1_auth())
    assert p1_refs.status_code == 200
    assert any(r["id"] == ref_id for r in p1_refs.json())

    journey = client.get("/api/v1/journey", headers=p1_auth())
    assert journey.status_code == 200
    j_events = journey.json()
    assert len(j_events) >= 3
    assert any(e["event_type"] == "referral_update" for e in j_events)
    assert "scores" not in str(j_events)
