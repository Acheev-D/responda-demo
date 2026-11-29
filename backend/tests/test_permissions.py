"""RESPONDA Security & Permission Tests (Phase 2).

MANDATORY ACCESS CONTROL TESTS (PROJECT.md §14):
1. Patient A cannot access Patient B's case (cross-patient access blocked).
2. Patient cannot get scores (schema isolation: scores field absent in patient responses).
3. Unassigned clinician blocked from accessing restricted case.
4. Wellness records remain private unless sharing is authorized.
5. Revoked consent blocks clinical access per documented policy.
6. Rejected image -> POST /images/{id}/analyse returns 409 Conflict.
7. Image URL is not publicly reachable without authorization.
"""

import os
import sys
import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, select

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import get_password_hash, create_access_token
from app.main import app
from app.models.entities import (
    User,
    UserRole,
    Consent,
    ConsentScope,
    ConsentStatus,
    Case,
    Image,
    Analysis,
    QualityStatus,
    PriorityTier,
    CaseStatus,
    WellnessEntry,
)


@pytest.fixture(scope="module")
def setup_test_db():
    # Fresh database for test session
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)

    with Session(engine) as db:
        # Create Patient A
        p_a = User(
            id=uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
            email="patientA@test.local",
            hashed_password=get_password_hash("password"),
            display_name="Patient A",
            role=UserRole.PATIENT,
        )
        # Create Patient B
        p_b = User(
            id=uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
            email="patientB@test.local",
            hashed_password=get_password_hash("password"),
            display_name="Patient B",
            role=UserRole.PATIENT,
        )
        # Create Doctor 1 (Assigned)
        doc1 = User(
            id=uuid.UUID("cccccccc-cccc-cccc-cccc-cccccccccccc"),
            email="doc1@test.local",
            hashed_password=get_password_hash("password"),
            display_name="Dr. Assigned",
            role=UserRole.CLINICIAN,
        )
        # Create Doctor 2 (Unassigned)
        doc2 = User(
            id=uuid.UUID("dddddddd-dddd-dddd-dddd-dddddddddddd"),
            email="doc2@test.local",
            hashed_password=get_password_hash("password"),
            display_name="Dr. Unassigned",
            role=UserRole.CLINICIAN,
        )
        db.add_all([p_a, p_b, doc1, doc2])
        db.commit()

        # Consent for Patient A
        c_a = Consent(
            patient_id=p_a.id,
            scope=ConsentScope.RESPIRATORY,
            consent_status=ConsentStatus.GRANTED,
        )
        db.add(c_a)

        # Case for Patient A assigned to Doc 1
        case_a = Case(
            id=uuid.UUID("11111111-0000-0000-0000-000000000001"),
            patient_id=p_a.id,
            assigned_clinician_id=doc1.id,
            symptoms={"cough": True, "breathing_difficulty": "Mild"},
            priority_tier=PriorityTier.PRIORITY_REVIEW,
            priority_reasons=["Mild breathing difficulty reported"],
            case_status=CaseStatus.SUBMITTED,
        )
        db.add(case_a)
        db.commit()

        # Rejected image for Case A
        img_rejected = Image(
            id=uuid.UUID("22222222-0000-0000-0000-000000000002"),
            case_id=case_a.id,
            storage_path="/private/uploads/rejected.png",
            file_type="image/png",
            file_size=1024,
            quality_status=QualityStatus.REJECTED,
            quality_reasons=["Non-medical photo detected"],
        )
        # Accepted image for Case A with analysis
        img_accepted = Image(
            id=uuid.UUID("33333333-0000-0000-0000-000000000003"),
            case_id=case_a.id,
            storage_path="/private/uploads/accepted.png",
            file_type="image/png",
            file_size=2048,
            quality_status=QualityStatus.ACCEPTED,
        )
        db.add_all([img_rejected, img_accepted])
        db.commit()

        analysis = Analysis(
            image_id=img_accepted.id,
            model_name="densenet121-res224-all",
            scores={"Pneumonia": 0.42, "Consolidation": 0.31},
        )
        db.add(analysis)

        # Wellness entry for Patient A: 1 private, 1 shared
        w_private = WellnessEntry(
            id=uuid.UUID("44444444-0000-0000-0000-000000000004"),
            patient_id=p_a.id,
            entry_type="mood",
            answers={"mood_score": 2, "note": "Private diary"},
            shared=False,
        )
        w_shared = WellnessEntry(
            id=uuid.UUID("55555555-0000-0000-0000-000000000005"),
            patient_id=p_a.id,
            entry_type="mood",
            answers={"mood_score": 4, "note": "Shared with team"},
            shared=True,
        )
        db.add_all([w_private, w_shared])
        db.commit()

    yield


@pytest.fixture(scope="module")
def client(setup_test_db):
    with TestClient(app) as c:
        yield c


def auth_headers(user_id: str) -> dict:
    token = create_access_token(subject=user_id)
    return {"Authorization": f"Bearer {token}"}


# ── TEST 1: Cross-Patient Access Blocked ──────────────────────────────────────
def test_cross_patient_access_is_blocked(client):
    """Patient B cannot read Patient A's case."""
    headers_b = auth_headers("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
    resp = client.get("/api/v1/cases/11111111-0000-0000-0000-000000000001", headers=headers_b)
    assert resp.status_code in (403, 404)


# ── TEST 2: Patient Response Schema Never Contains Model Scores ───────────────
def test_patient_cannot_get_scores(client):
    """Patient reading their own case must receive ZERO model score fields."""
    headers_a = auth_headers("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    resp = client.get("/api/v1/cases/11111111-0000-0000-0000-000000000001", headers=headers_a)
    assert resp.status_code == 200
    data = resp.json()
    # Strictly assert that no score fields exist in the returned dictionary
    assert "scores" not in data
    assert "model_scores" not in data
    assert "model_name" not in data
    assert "Pneumonia" not in str(data)


# ── TEST 3: Unassigned Clinician Blocked from Restricted Case ─────────────────
def test_unassigned_clinician_blocked(client):
    """Dr. Unassigned cannot access a case assigned to Dr. Assigned."""
    headers_doc2 = auth_headers("dddddddd-dddd-dddd-dddd-dddddddddddd")
    resp = client.get("/api/v1/doctor/cases/11111111-0000-0000-0000-000000000001", headers=headers_doc2)
    assert resp.status_code == 403
    assert "forbidden" in resp.json()["detail"].lower()


# ── TEST 4: Wellness Records Remain Private Unless Sharing Authorized ─────────
def test_wellness_private_unless_shared(client):
    """Clinician querying patient wellness only receives shared=True records."""
    headers_doc1 = auth_headers("cccccccc-cccc-cccc-cccc-cccccccccccc")
    resp = client.get(
        "/api/v1/wellness/patient/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        headers=headers_doc1,
    )
    assert resp.status_code == 200
    records = resp.json()
    assert len(records) == 1
    assert records[0]["shared"] is True
    assert "Private diary" not in str(records)


# ── TEST 5: Revoked Consent Blocks Clinical Access ────────────────────────────
def test_revoked_consent_blocks_access(client):
    """When patient revokes consent, clinician cannot review the case."""
    headers_a = auth_headers("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    headers_doc1 = auth_headers("cccccccc-cccc-cccc-cccc-cccccccccccc")

    # Get patient's consent
    consents_resp = client.get("/api/v1/consents", headers=headers_a)
    assert consents_resp.status_code == 200
    c_id = consents_resp.json()[0]["id"]

    # Revoke consent
    patch_resp = client.patch(
        f"/api/v1/consents/{c_id}",
        json={"consent_status": "REVOKED"},
        headers=headers_a,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["consent_status"] == "REVOKED"

    # Clinician attempts to access the case now -> blocked!
    doc_resp = client.get("/api/v1/doctor/cases/11111111-0000-0000-0000-000000000001", headers=headers_doc1)
    assert doc_resp.status_code == 403
    assert "consent" in doc_resp.json()["detail"].lower()

    # Re-grant for any other tests
    client.patch(
        f"/api/v1/consents/{c_id}",
        json={"consent_status": "GRANTED"},
        headers=headers_a,
    )


# ── TEST 6: Rejected Image Never Reaches Inference (409 Conflict) ─────────────
def test_rejected_image_analyse_returns_409(client):
    """POST /images/{id}/analyse must return 409 Conflict for non-ACCEPTED images."""
    headers_a = auth_headers("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    resp = client.post(
        "/api/v1/images/22222222-0000-0000-0000-000000000002/analyse",
        headers=headers_a,
    )
    assert resp.status_code == 409
    assert "ACCEPTED" in resp.json()["detail"]


# ── TEST 7: Image URL is Not Publicly Reachable ───────────────────────────────
def test_image_url_not_publicly_reachable(client):
    """Unauthenticated request to GET /images/{id} must be rejected."""
    resp = client.get("/api/v1/images/22222222-0000-0000-0000-000000000002")
    assert resp.status_code == 401


# ── TEST 8: Real Seeded Second Clinician (doctor2) Blocked from Unassigned Case ─
def test_seeded_doctor2_blocked_from_unassigned_case(client):
    """
    Uses the REAL seeded second clinician UUID (from database/seed.py:
    doctor2@demo.responda, UUID 66666666-6666-6666-6666-666666666666) to prove
    an unassigned clinician cannot access a case assigned to another doctor.

    PROJECT.md §14: "Mandatory tests (pytest): unassigned clinician blocked."
    PROJECT.md STEP 0 audit requirement: "add a test that uses the real seeded
    second clinician to prove an unassigned clinician is blocked from a case."
    """
    # Seed the second clinician (doctor2) using its real UUID from database/seed.py
    with Session(engine) as db:
        doctor2_id = uuid.UUID("66666666-6666-6666-6666-666666666666")
        if not db.get(User, doctor2_id):
            db.add(User(
                id=doctor2_id,
                email="doctor2@demo.responda",
                hashed_password=get_password_hash("demo1234"),
                display_name="Dr. James Okafor, MD (General Practice) [Demonstration data]",
                role=UserRole.CLINICIAN,
                is_active=True,
            ))
            db.commit()

    # doctor2 JWT (using real seeded UUID)
    doctor2_headers = auth_headers("66666666-6666-6666-6666-666666666666")

    # The case in this test module is assigned to doc1 (cccccccc-...), not doctor2
    resp = client.get(
        "/api/v1/doctor/cases/11111111-0000-0000-0000-000000000001",
        headers=doctor2_headers,
    )
    assert resp.status_code == 403, (
        f"Seeded doctor2 (unassigned) must be blocked (403), got {resp.status_code}"
    )
    assert "forbidden" in resp.json()["detail"].lower()


# ── TEST 9: Unassigned Case (assigned_clinician_id=None) Cannot Be Accessed Directly ─
def test_unassigned_null_case_blocked_until_claimed(client):
    """Clinician cannot access an unassigned case (assigned_clinician_id=None) or its image/analysis directly."""
    headers_pat = auth_headers("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
    headers_doc1 = auth_headers("cccccccc-cccc-cccc-cccc-cccccccccccc")

    c_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "cough": True}, "emergency_flags": []},
        headers=headers_pat,
    )
    assert c_resp.status_code == 201
    case_id = c_resp.json()["id"]

    # Unassigned case must be blocked from direct detail & review & referral
    assert client.get(f"/api/v1/doctor/cases/{case_id}", headers=headers_doc1).status_code == 403
    assert client.post(
        f"/api/v1/cases/{case_id}/review",
        json={"review_notes": "Attempt without assignment"},
        headers=headers_doc1,
    ).status_code == 403
    assert client.post(
        f"/api/v1/cases/{case_id}/referrals",
        json={"destination": "Pulmonology Clinic"},
        headers=headers_doc1,
    ).status_code == 403

    # Also test AI analysis authorization for unassigned clinician and wrong patient
    assert client.post(
        "/api/v1/images/33333333-0000-0000-0000-000000000003/analyse",
        headers=auth_headers("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"),
    ).status_code == 403
    assert client.post(
        "/api/v1/images/33333333-0000-0000-0000-000000000003/analyse",
        headers=auth_headers("dddddddd-dddd-dddd-dddd-dddddddddddd"),
    ).status_code == 403

    # Explicit assign grants access to doc1
    assign_resp = client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=headers_doc1)
    assert assign_resp.status_code == 200
    assert client.get(f"/api/v1/doctor/cases/{case_id}", headers=headers_doc1).status_code == 200


# ── TEST 10: Cookie-Based Auth, CSRF Enforcement & Audit Chain Integrity ──────
def test_cookie_auth_csrf_and_audit_integrity(client):
    """Verify httpOnly cookie auth (no token in JSON), CSRF protection, and audit chain."""
    from app.models.entities import AuditLog
    from app.services.audit_service import verify_audit_chain

    unique_email = f"reg_{uuid.uuid4().hex[:8]}@test.local"
    reg_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": unique_email,
            "password": "StrongPassword123!",
            "display_name": "Registered Test Patient",
            "consent_accepted": True,
        },
    )
    assert reg_resp.status_code == 201
    reg_json = reg_resp.json()
    assert "access_token" not in reg_json
    assert reg_json["user"]["email"] == unique_email
    assert "access_token" in client.cookies
    assert "csrf_token" in client.cookies

    # Cookie-authenticated POST without X-CSRF-Token must be blocked (403)
    no_csrf_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "18-39", "cough": True}, "emergency_flags": []},
    )
    assert no_csrf_resp.status_code == 403

    # Cookie-authenticated POST with valid X-CSRF-Token must succeed
    csrf_val = client.cookies.get("csrf_token")
    with_csrf_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "18-39", "cough": True}, "emergency_flags": []},
        headers={"X-CSRF-Token": csrf_val},
    )
    assert with_csrf_resp.status_code == 201

    # Logout clears session
    logout_resp = client.post("/api/v1/auth/logout")
    assert logout_resp.status_code == 200
    assert client.get("/api/v1/auth/users/me").status_code == 401

    # Verify audit log hash chain integrity and zero password leakage
    with Session(engine) as db:
        logs = db.exec(select(AuditLog).order_by(AuditLog.timestamp.asc())).all()
        assert len(logs) > 0
        assert verify_audit_chain(logs)
        assert "StrongPassword123!" not in str([l.details for l in logs])
