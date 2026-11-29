"""RESPONDA Clinician Console & Authorised Image Streaming Tests (Phase 5).

Tests:
1. Queue sorting: EMERGENCY > PRIORITY_REVIEW > MANUAL_REVIEW > ROUTINE.
2. Authorised image streaming returns 200 + actual image bytes for owner/clinician, 403 for unassigned.
3. Clinician review saves notes and records audit log.
4. Priority override without written reason is rejected (400).
5. Priority override with reason updates tier and logs PRIORITY_OVERRIDE in audit_history.
6. Clinician stats endpoint returns counts per tier.
"""

import io
import os
import sys
import uuid

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image as PILImage
from sqlmodel import Session, select

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import Consent, ConsentScope, ConsentStatus, User, UserRole


@pytest.fixture(scope="module")
def setup_clinician_db():
    init_db()
    with Session(engine) as db:
        users = [
            (uuid.UUID("99999999-1111-1111-1111-111111111111"), "clin_pat@test.local", "Clin Test Patient", UserRole.PATIENT),
            (uuid.UUID("99999999-2222-2222-2222-222222222222"), "clin_doc1@test.local", "Dr. Primary", UserRole.CLINICIAN),
            (uuid.UUID("99999999-3333-3333-3333-333333333333"), "clin_doc2@test.local", "Dr. Other", UserRole.CLINICIAN),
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

        pat_id = uuid.UUID("99999999-1111-1111-1111-111111111111")
        stmt = select(Consent).where(Consent.patient_id == pat_id).where(Consent.scope == ConsentScope.RESPIRATORY)
        if not db.exec(stmt).first():
            db.add(
                Consent(
                    patient_id=pat_id,
                    scope=ConsentScope.RESPIRATORY,
                    consent_status=ConsentStatus.GRANTED,
                )
            )
            db.commit()
    yield


@pytest.fixture(scope="module")
def client(setup_clinician_db):
    with TestClient(app) as c:
        yield c


def pat_auth():
    return {"Authorization": f"Bearer {create_access_token('99999999-1111-1111-1111-111111111111')}"}


def doc1_auth():
    return {"Authorization": f"Bearer {create_access_token('99999999-2222-2222-2222-222222222222')}"}


def doc2_auth():
    return {"Authorization": f"Bearer {create_access_token('99999999-3333-3333-3333-333333333333')}"}


def _sample_png() -> io.BytesIO:
    arr = np.zeros((256, 256), dtype=np.uint8)
    y, x = np.ogrid[:256, :256]
    arr[:] = ((x + y) * 160 // 512 + 40).astype(np.uint8)
    arr[40:210, 40:115] = 55
    arr[40:210, 140:215] = 60
    buf = io.BytesIO()
    PILImage.fromarray(arr, mode="L").convert("RGB").save(buf, format="PNG")
    buf.seek(0)
    return buf


def test_queue_priority_ordering(client):
    # Submit ROUTINE first, then EMERGENCY -> queue must place EMERGENCY ahead of ROUTINE
    r_routine = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "18-39", "cough": True}, "emergency_flags": []},
        headers=pat_auth(),
    )
    r_emerg = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "breathing_difficulty": "Severe"}, "emergency_flags": ["Severe chest pain"]},
        headers=pat_auth(),
    )
    assert r_routine.status_code == 201
    assert r_emerg.status_code == 201

    q_resp = client.get("/api/v1/doctor/queue", headers=doc1_auth())
    assert q_resp.status_code == 200
    queue = q_resp.json()
    tiers = [c["priority_tier"] for c in queue]
    rank_map = {"EMERGENCY": 4, "PRIORITY_REVIEW": 3, "MANUAL_REVIEW": 2, "ROUTINE": 1}
    ranks = [rank_map[t] for t in tiers]
    assert ranks == sorted(ranks, reverse=True)


def test_authorised_image_streaming(client):
    c_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "cough": True}, "emergency_flags": []},
        headers=pat_auth(),
    )
    case_id = c_resp.json()["id"]

    up_resp = client.post(
        f"/api/v1/cases/{case_id}/image",
        files={"file": ("xray.png", _sample_png(), "image/png")},
        headers=pat_auth(),
    )
    image_id = up_resp.json()["image_id"]

    # Patient owner can stream
    p_stream = client.get(f"/api/v1/images/{image_id}", headers=pat_auth())
    assert p_stream.status_code == 200
    assert p_stream.headers["content-type"].startswith("image/")
    assert len(p_stream.content) > 100

    # Unassigned clinician cannot stream image before claiming the case
    unassigned_stream = client.get(f"/api/v1/images/{image_id}", headers=doc1_auth())
    assert unassigned_stream.status_code == 403

    # Clinician claims/assigns the case from queue
    assign_resp = client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=doc1_auth())
    assert assign_resp.status_code == 200

    # Authorised assigned clinician can stream
    d_stream = client.get(f"/api/v1/images/{image_id}", headers=doc1_auth())
    assert d_stream.status_code == 200
    assert len(d_stream.content) > 100

    # Other clinician is still blocked
    other_stream = client.get(f"/api/v1/images/{image_id}", headers=doc2_auth())
    assert other_stream.status_code == 403


def test_review_and_override_audit_flow(client):
    c_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "18-39", "cough": True}, "emergency_flags": []},
        headers=pat_auth(),
    )
    case_id = c_resp.json()["id"]

    # Claim case before reviewing
    assign_resp = client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=doc1_auth())
    assert assign_resp.status_code == 200

    # Override without written reason must fail with 400
    bad_override = client.post(
        f"/api/v1/cases/{case_id}/review",
        json={"review_notes": "Checking", "priority_override": "PRIORITY_REVIEW", "override_reason": ""},
        headers=doc1_auth(),
    )
    assert bad_override.status_code == 400

    # Valid review + override with reason
    good_review = client.post(
        f"/api/v1/cases/{case_id}/review",
        json={
            "review_notes": "Patient reports worsening nocturnal cough; escalating for prompt clinic call.",
            "priority_override": "PRIORITY_REVIEW",
            "override_reason": "Clinical history warrants earlier follow-up",
        },
        headers=doc1_auth(),
    )
    assert good_review.status_code == 201

    # Verify detail reflects updated tier, notes, and audit history
    detail = client.get(f"/api/v1/doctor/cases/{case_id}", headers=doc1_auth())
    assert detail.status_code == 200
    d = detail.json()
    assert d["priority_tier"] == "PRIORITY_REVIEW"
    assert d["case_status"] == "REVIEWED"
    assert len(d["reviews"]) == 1
    assert any(a["action"] == "PRIORITY_OVERRIDE" for a in d["audit_history"])

    # Now case is assigned to doc1; doc2 must be blocked (403)
    blocked = client.get(f"/api/v1/doctor/cases/{case_id}", headers=doc2_auth())
    assert blocked.status_code == 403


def test_clinician_stats_endpoint(client):
    resp = client.get("/api/v1/doctor/stats", headers=doc1_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert "total_assigned" in data
    assert "emergency" in data
    assert "pending_referrals" in data
