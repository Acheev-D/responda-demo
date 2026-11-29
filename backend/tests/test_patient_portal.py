import io
import os
import sys
import uuid

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import User, UserRole


@pytest.fixture(scope="module")
def setup_portal_db():
    init_db()
    with Session(engine) as db:
        p1 = User(
            id=uuid.uuid4(),
            email=f"portal_p1_{uuid.uuid4().hex[:6]}@test.responda",
            hashed_password=get_password_hash("demo1234"),
            display_name="Portal Patient 1",
            role=UserRole.PATIENT,
        )
        p2 = User(
            id=uuid.uuid4(),
            email=f"portal_p2_{uuid.uuid4().hex[:6]}@test.responda",
            hashed_password=get_password_hash("demo1234"),
            display_name="Portal Patient 2",
            role=UserRole.PATIENT,
        )
        doc = User(
            id=uuid.uuid4(),
            email=f"portal_doc_{uuid.uuid4().hex[:6]}@test.responda",
            hashed_password=get_password_hash("demo1234"),
            display_name="Dr. Portal Test",
            role=UserRole.CLINICIAN,
        )
        db.add_all([p1, p2, doc])
        db.commit()
        db.refresh(p1)
        db.refresh(p2)
        db.refresh(doc)
        return p1, p2, doc


def _auth_headers(user: User):
    token = create_access_token(str(user.id))
    return {"Authorization": f"Bearer {token}"}


def test_smart_symptom_assistant_emergency_override_and_isolation(setup_portal_db):
    p1, p2, _ = setup_portal_db
    with TestClient(app) as client:
        h1 = _auth_headers(p1)
        h2 = _auth_headers(p2)

        # 1. Routine low risk
        low = client.post(
            "/api/v1/patient/assessments",
            headers=h1,
            json={
                "category": "skin",
                "language": "en",
                "symptoms": ["mild itching"],
                "duration": "1-2 days",
                "severity": "mild",
                "warning_signs": [],
            },
        )
        assert low.status_code == 201
        assert low.json()["risk_level"] == "LOW_RISK"
        assert low.json()["emergency_override"] is False

        # 2. Emergency warning sign overrides routine to HIGH_RISK
        high = client.post(
            "/api/v1/patient/assessments",
            headers=h1,
            json={
                "category": "wound",
                "language": "hi",
                "symptoms": ["cut on hand"],
                "duration": "1-2 days",
                "severity": "mild",
                "warning_signs": ["uncontrolled bleeding"],
            },
        )
        assert high.status_code == 201
        data = high.json()
        assert data["risk_level"] == "HIGH_RISK"
        assert data["emergency_override"] is True
        assert data["clinician_review_required"] is True

        # 3. Upload valid photo to assessment
        buf = io.BytesIO()
        Image.new("RGB", (240, 240), color=(210, 180, 170)).save(buf, format="JPEG")
        buf.seek(0)
        up = client.post(
            f"/api/v1/patient/assessments/{data['id']}/photo",
            headers=h1,
            files={"file": ("wound.jpg", buf, "image/jpeg")},
        )
        assert up.status_code == 200
        assert up.json()["has_photo"] is True

        # 4. Cross-patient access blocked
        blocked = client.get(f"/api/v1/patient/assessments/{data['id']}/photo", headers=h2)
        assert blocked.status_code == 403


def test_appointments_records_and_emergency_contacts(setup_portal_db):
    p1, _, doc = setup_portal_db
    with TestClient(app) as client:
        h1 = _auth_headers(p1)

        # List clinicians
        clins = client.get("/api/v1/patient/clinicians", headers=h1)
        assert clins.status_code == 200
        assert any(c["id"] == str(doc.id) for c in clins.json())

        # Create appointment
        created = client.post(
            "/api/v1/patient/appointments",
            headers=h1,
            json={
                "clinician_id": str(doc.id),
                "appointment_date": "2026-12-05",
                "time_slot": "10:30 AM",
                "reason": "Follow-up respiratory consultation",
            },
        )
        assert created.status_code == 201
        appt_id = created.json()["id"]
        assert created.json()["status"] == "REQUESTED"

        # Reschedule
        resched = client.patch(
            f"/api/v1/patient/appointments/{appt_id}",
            headers=h1,
            json={"appointment_date": "2026-12-06", "status": "RESCHEDULED"},
        )
        assert resched.status_code == 200
        assert resched.json()["status"] == "RESCHEDULED"

        # Emergency contacts CRUD
        ec = client.post(
            "/api/v1/patient/emergency-contacts",
            headers=h1,
            json={"name": "Meera Sharma", "relationship": "Spouse", "phone": "+91 9876543210", "is_primary": True},
        )
        assert ec.status_code == 201
        ec_id = ec.json()["id"]

        listed = client.get("/api/v1/patient/emergency-contacts", headers=h1)
        assert listed.status_code == 200
        assert any(item["id"] == ec_id for item in listed.json())

        deleted = client.delete(f"/api/v1/patient/emergency-contacts/{ec_id}", headers=h1)
        assert deleted.status_code == 200

        # Personal health records & overview
        records = client.get("/api/v1/patient/records", headers=h1)
        assert records.status_code == 200
        assert "records" in records.json()

        overview = client.get("/api/v1/patient/overview", headers=h1)
        assert overview.status_code == 200
        assert "counts" in overview.json()
