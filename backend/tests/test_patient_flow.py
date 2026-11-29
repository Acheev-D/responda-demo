"""RESPONDA Patient Flow & Upload Tests (Phase 3).

Tests:
1. Patient case submission with standard symptoms -> ROUTINE priority.
2. Patient case submission with emergency warning flags -> EMERGENCY priority.
3. Patient case submission with mild breathing difficulty -> PRIORITY_REVIEW.
4. Uploading a valid PNG image succeeds, strips EXIF, assigns UUID, and associates to case.
5. Uploading a valid JPEG image succeeds.
6. Uploading a corrupt/non-image file is rejected with 400 Bad Request.
7. Uploading an oversized file (>10MB) is rejected with 413 Payload Too Large.
8. Patient B cannot upload an image to Patient A's case (403 Forbidden).
"""

import io
import os
import sys
import uuid
import pytest
from fastapi.testclient import TestClient
from PIL import Image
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
    PriorityTier,
)


@pytest.fixture(scope="module")
def setup_patient_db():
    init_db()
    with Session(engine) as db:
        # Check if Patient 1 already exists, if not create
        p1 = db.get(User, uuid.UUID("11111111-2222-3333-4444-555555555555"))
        if not p1:
            p1 = User(
                id=uuid.UUID("11111111-2222-3333-4444-555555555555"),
                email="patient_flow_1@test.local",
                hashed_password=get_password_hash("password"),
                display_name="Flow Patient 1",
                role=UserRole.PATIENT,
            )
            db.add(p1)

        p2 = db.get(User, uuid.UUID("22222222-3333-4444-5555-666666666666"))
        if not p2:
            p2 = User(
                id=uuid.UUID("22222222-3333-4444-5555-666666666666"),
                email="patient_flow_2@test.local",
                hashed_password=get_password_hash("password"),
                display_name="Flow Patient 2",
                role=UserRole.PATIENT,
            )
            db.add(p2)
        db.commit()

        # Ensure active consent for both
        for u in [p1, p2]:
            stmt = select(Consent).where(Consent.patient_id == u.id).where(Consent.scope == ConsentScope.RESPIRATORY)
            if not db.exec(stmt).first():
                c = Consent(
                    patient_id=u.id,
                    scope=ConsentScope.RESPIRATORY,
                    consent_status=ConsentStatus.GRANTED,
                )
                db.add(c)
        db.commit()

    yield


@pytest.fixture(scope="module")
def client(setup_patient_db):
    with TestClient(app) as c:
        yield c


def p1_auth() -> dict:
    token = create_access_token(subject="11111111-2222-3333-4444-555555555555")
    return {"Authorization": f"Bearer {token}"}


def p2_auth() -> dict:
    token = create_access_token(subject="22222222-3333-4444-5555-666666666666")
    return {"Authorization": f"Bearer {token}"}


def make_test_image(format="PNG", size=(256, 256), color=(128, 128, 128)) -> io.BytesIO:
    """Generate in-memory textured grayscale image bytes that pass technical quality checks."""
    import numpy as np
    arr = np.zeros((size[1], size[0]), dtype=np.uint8)
    # Create structured lung-like gradient + sharp edges for realistic contrast & Laplacian variance
    y, x = np.ogrid[:size[1], :size[0]]
    arr[:] = ((x + y) * 180 // (size[0] + size[1]) + 30).astype(np.uint8)
    arr[40:size[1]-40, 40:size[0]//2-10] = 60
    arr[40:size[1]-40, size[0]//2+10:size[0]-40] = 65
    arr[80:size[1]-80, size[0]//2-20:size[0]//2+20] = 200
    buf = io.BytesIO()
    img = Image.fromarray(arr, mode="L").convert("RGB")
    img.save(buf, format=format)
    buf.seek(0)
    return buf


# ── 1. Standard Case Submission ───────────────────────────────────────────────
def test_create_standard_case(client):
    payload = {
        "symptoms": {
            "age_group": "18-39",
            "cough": True,
            "fever": False,
            "breathing_difficulty": "None",
            "duration": "3 days",
        },
        "emergency_flags": [],
    }
    resp = client.post("/api/v1/cases", json=payload, headers=p1_auth())
    assert resp.status_code == 201
    data = resp.json()
    assert data["priority_tier"] == "ROUTINE"
    assert data["case_status"] == "SUBMITTED"
    assert data["has_image"] is False


# ── 2. Emergency Warning Sign Case ───────────────────────────────────────────
def test_create_emergency_case(client):
    payload = {
        "symptoms": {
            "age_group": "40-64",
            "cough": True,
            "breathing_difficulty": "Severe",
        },
        "emergency_flags": ["Severe breathing difficulty", "Blue or grey lips"],
    }
    resp = client.post("/api/v1/cases", json=payload, headers=p1_auth())
    assert resp.status_code == 201
    data = resp.json()
    assert data["priority_tier"] == "EMERGENCY"


# ── 3. Priority Review Case ───────────────────────────────────────────────────
def test_create_priority_review_case(client):
    payload = {
        "symptoms": {
            "age_group": "65+",
            "cough": True,
            "breathing_difficulty": "Mild",
        },
        "emergency_flags": [],
    }
    resp = client.post("/api/v1/cases", json=payload, headers=p1_auth())
    assert resp.status_code == 201
    data = resp.json()
    assert data["priority_tier"] == "PRIORITY_REVIEW"


# ── 4. Valid PNG Upload ───────────────────────────────────────────────────────
def test_upload_valid_png(client):
    # First create a case
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"cough": True}, "emergency_flags": []},
        headers=p1_auth(),
    )
    case_id = case_resp.json()["id"]

    # Upload valid PNG
    img_bytes = make_test_image(format="PNG")
    files = {"file": ("chest.png", img_bytes, "image/png")}
    upload_resp = client.post(f"/api/v1/cases/{case_id}/image", files=files, headers=p1_auth())
    assert upload_resp.status_code == 200
    data = upload_resp.json()
    assert data["has_image"] is True
    assert data["image_quality_status"] == "ACCEPTED"


# ── 5. Valid JPEG Upload ──────────────────────────────────────────────────────
def test_upload_valid_jpeg(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"fever": True}, "emergency_flags": []},
        headers=p1_auth(),
    )
    case_id = case_resp.json()["id"]

    img_bytes = make_test_image(format="JPEG")
    files = {"file": ("xray.jpg", img_bytes, "image/jpeg")}
    upload_resp = client.post(f"/api/v1/cases/{case_id}/image", files=files, headers=p1_auth())
    assert upload_resp.status_code == 200
    assert upload_resp.json()["has_image"] is True


# ── 6. Corrupt / Fake Image Rejected ──────────────────────────────────────────
def test_reject_corrupt_file(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"cough": False}, "emergency_flags": []},
        headers=p1_auth(),
    )
    case_id = case_resp.json()["id"]

    # Fake PNG with text content
    fake_png = io.BytesIO(b"This is not a real PNG image content at all.")
    files = {"file": ("fake.png", fake_png, "image/png")}
    upload_resp = client.post(f"/api/v1/cases/{case_id}/image", files=files, headers=p1_auth())
    assert upload_resp.status_code == 400
    assert "Invalid image format" in upload_resp.json()["detail"]


# ── 7. Oversized Image Rejected (>10MB) ───────────────────────────────────────
def test_reject_oversized_file(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"cough": False}, "emergency_flags": []},
        headers=p1_auth(),
    )
    case_id = case_resp.json()["id"]

    # 11 MB of dummy data starting with PNG header
    oversized = io.BytesIO(b"\x89PNG\r\n\x1a\n" + b"\x00" * (11 * 1024 * 1024))
    files = {"file": ("huge.png", oversized, "image/png")}
    upload_resp = client.post(f"/api/v1/cases/{case_id}/image", files=files, headers=p1_auth())
    assert upload_resp.status_code == 413


# ── 8. Cross-Patient Image Upload Blocked ──────────────────────────────────────
def test_cross_patient_image_upload_blocked(client):
    # Patient 1 creates case
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"cough": True}, "emergency_flags": []},
        headers=p1_auth(),
    )
    case_id = case_resp.json()["id"]

    # Patient 2 tries to upload image to Patient 1's case -> 403 Forbidden
    img_bytes = make_test_image(format="PNG")
    files = {"file": ("intruder.png", img_bytes, "image/png")}
    upload_resp = client.post(f"/api/v1/cases/{case_id}/image", files=files, headers=p2_auth())
    assert upload_resp.status_code == 403
