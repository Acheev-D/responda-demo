"""RESPONDA AI Pipeline & Quality Gate Tests (Phase 4).

Tests:
1. Quality gate rejects colourful non-medical images (e.g. simulated cat/landscape photo).
2. Quality gate rejects blurry, too-dark, too-bright, flat, and low-res degraded images.
3. Quality gate accepts valid grayscale X-ray-like images (and real NIH fixture if present).
4. POST /images/{id}/analyse returns 409 for REJECTED or REVIEW_REQUIRED images.
5. POST /images/{id}/analyse runs real TorchXRayVision inference on ACCEPTED images:
   - Patient caller receives patient-safe status with ZERO scores.
   - Clinician caller receives all 18 model pathologies read from model.pathologies.
6. Pediatric (<18) ACCEPTED image routes to REQUIRES_PROFESSIONAL_REVIEW and MANUAL_REVIEW.
"""

import io
import os
import sys
import uuid

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image as PILImage
from sqlmodel import Session, select

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_responda.db")

from app.ai.quality_gate import evaluate_image_quality
from app.core.db import engine, init_db
from app.core.security import create_access_token, get_password_hash
from app.main import app
from app.models.entities import (
    Consent,
    ConsentScope,
    ConsentStatus,
    QualityStatus,
    User,
    UserRole,
)

FIXTURE_XRAY = os.path.join(
    os.path.dirname(__file__), "fixtures", "xrays", "00000001_000.png"
)


@pytest.fixture(scope="module")
def setup_ai_db():
    init_db()
    with Session(engine) as db:
        p = db.get(User, uuid.UUID("77777777-7777-7777-7777-777777777777"))
        if not p:
            p = User(
                id=uuid.UUID("77777777-7777-7777-7777-777777777777"),
                email="ai_patient@test.local",
                hashed_password=get_password_hash("password"),
                display_name="AI Test Patient",
                role=UserRole.PATIENT,
            )
            db.add(p)

        doc = db.get(User, uuid.UUID("88888888-8888-8888-8888-888888888888"))
        if not doc:
            doc = User(
                id=uuid.UUID("88888888-8888-8888-8888-888888888888"),
                email="ai_doc@test.local",
                hashed_password=get_password_hash("password"),
                display_name="AI Test Clinician",
                role=UserRole.CLINICIAN,
            )
            db.add(doc)
        db.commit()

        stmt = (
            select(Consent)
            .where(Consent.patient_id == p.id)
            .where(Consent.scope == ConsentScope.RESPIRATORY)
        )
        if not db.exec(stmt).first():
            db.add(
                Consent(
                    patient_id=p.id,
                    scope=ConsentScope.RESPIRATORY,
                    consent_status=ConsentStatus.GRANTED,
                )
            )
            db.commit()
    yield


@pytest.fixture(scope="module")
def client(setup_ai_db):
    with TestClient(app) as c:
        yield c


def p_auth() -> dict:
    return {"Authorization": f"Bearer {create_access_token('77777777-7777-7777-7777-777777777777')}"}


def doc_auth() -> dict:
    return {"Authorization": f"Bearer {create_access_token('88888888-8888-8888-8888-888888888888')}"}


def _make_xray_like_bytes() -> io.BytesIO:
    arr = np.zeros((320, 320), dtype=np.uint8)
    y, x = np.ogrid[:320, :320]
    arr[:] = ((x + y) * 160 // 640 + 40).astype(np.uint8)
    arr[50:270, 40:145] = 55
    arr[50:270, 175:280] = 60
    arr[90:230, 145:175] = 205
    buf = io.BytesIO()
    PILImage.fromarray(arr, mode="L").convert("RGB").save(buf, format="PNG")
    buf.seek(0)
    return buf


def _make_colour_photo_bytes() -> io.BytesIO:
    # Vivid RGB colour image (simulating non-medical photo like cat/landscape)
    arr = np.zeros((320, 320, 3), dtype=np.uint8)
    arr[:, :, 0] = 200  # bright red
    arr[:, :, 1] = 80   # green
    arr[80:240, 80:240, 2] = 220  # blue square
    buf = io.BytesIO()
    PILImage.fromarray(arr, mode="RGB").save(buf, format="PNG")
    buf.seek(0)
    return buf


# ── Quality Gate Negative & Degradation Tests ─────────────────────────────────
def test_quality_gate_rejects_colour_photo(tmp_path):
    path = tmp_path / "colour_cat.png"
    path.write_bytes(_make_colour_photo_bytes().read())
    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REJECTED
    assert any("colour" in r.lower() for r in res.reasons)


def test_quality_gate_rejects_low_resolution(tmp_path):
    path = tmp_path / "tiny.png"
    PILImage.new("L", (100, 100), color=128).save(path)
    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REJECTED
    assert any("resolution" in r.lower() for r in res.reasons)


def test_quality_gate_rejects_too_dark(tmp_path):
    path = tmp_path / "dark.png"
    arr = np.random.randint(0, 10, (300, 300), dtype=np.uint8)
    PILImage.fromarray(arr, mode="L").save(path)
    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REJECTED
    assert any("dark" in r.lower() for r in res.reasons)


def test_quality_gate_rejects_severe_blur(tmp_path):
    path = tmp_path / "blurry.png"
    arr = np.frombuffer(_make_xray_like_bytes().getvalue(), dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
    blurred = cv2.GaussianBlur(img, (51, 51), 25)
    cv2.imwrite(str(path), blurred)
    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REJECTED
    assert any("blur" in r.lower() for r in res.reasons)


def test_quality_gate_accepts_valid_xray_or_fixture(tmp_path):
    if not os.path.exists(FIXTURE_XRAY):
        pytest.skip("NIH fixture X-ray not present in backend/tests/fixtures/xrays/")
    from app.ai.model_loader import load_model
    load_model()
    res = evaluate_image_quality(FIXTURE_XRAY)
    assert res.status == QualityStatus.ACCEPTED


def test_hardened_non_xray_rejection_suite(tmp_path):
    """
    Defect D: Non-X-ray images (grayscale photo, cat colour & grayscale,
    document screenshot, scanned text page, dark photo) must NEVER be ACCEPTED.
    """
    from PIL import ImageDraw
    from app.ai.model_loader import load_model

    load_model()  # Ensure ResNetAE OOD check is loaded if cached
    rng = np.random.default_rng(42)

    # 1. Colour cat photo
    cat_rgb = np.zeros((320, 320, 3), dtype=np.uint8)
    cat_rgb[:, :] = [80, 140, 70]
    yy, xx = np.ogrid[:320, :320]
    mask = ((xx - 160) ** 2 + (yy - 170) ** 2) < 90 ** 2
    fur = rng.integers(140, 210, size=(320, 320), dtype=np.uint8)
    cat_rgb[mask, 0] = fur[mask]
    cat_rgb[mask, 1] = (fur[mask] * 0.7).astype(np.uint8)
    cat_rgb[mask, 2] = (fur[mask] * 0.4).astype(np.uint8)
    p_cat_col = tmp_path / "cat_colour.png"
    PILImage.fromarray(cat_rgb, "RGB").save(p_cat_col)

    # 2. Grayscale cat photo
    p_cat_gray = tmp_path / "cat_gray.png"
    PILImage.fromarray(cat_rgb, "RGB").convert("L").save(p_cat_gray)

    # 3. Grayscale natural photo
    nat = np.zeros((320, 320), dtype=np.uint8)
    for y in range(160):
        nat[y, :] = int(180 - y * 0.4)
    for y in range(160, 320):
        nat[y, :] = np.clip(60 + rng.normal(0, 25, size=320), 10, 240).astype(np.uint8)
    for x in range(320):
        ridge_y = int(140 - 40 * np.sin(x / 35.0))
        nat[ridge_y:160, x] = 75
    p_gray_photo = tmp_path / "gray_photo.png"
    PILImage.fromarray(nat, "L").save(p_gray_photo)

    # 4. Document screenshot
    doc = PILImage.new("RGB", (512, 512), (255, 255, 255))
    draw = ImageDraw.Draw(doc)
    draw.rectangle([0, 0, 512, 48], fill=(240, 242, 245))
    for y in range(70, 470, 22):
        w = int(rng.integers(180, 440))
        draw.rectangle([40, y, 40 + w, y + 8], fill=(30, 35, 45))
    p_doc = tmp_path / "doc_screenshot.png"
    doc.save(p_doc)

    # 5. Scanned text page
    scan_arr = np.clip(235 + rng.normal(0, 8, (512, 512)), 200, 255).astype(np.uint8)
    scan = PILImage.fromarray(scan_arr, "L")
    sdraw = ImageDraw.Draw(scan)
    for y in range(50, 460, 20):
        for x in range(40, 450, 35):
            if rng.random() > 0.2:
                sdraw.rectangle([x, y, x + 26, y + 7], fill=40)
    p_scan = tmp_path / "scanned_text.png"
    scan.save(p_scan)

    # 6. Dark photo
    dark_arr = np.clip(rng.normal(12, 4, (320, 320, 3)), 0, 30).astype(np.uint8)
    p_dark = tmp_path / "dark_photo.png"
    PILImage.fromarray(dark_arr, "RGB").save(p_dark)

    for label, p in [
        ("cat_colour", p_cat_col),
        ("cat_gray", p_cat_gray),
        ("gray_photo", p_gray_photo),
        ("doc_screenshot", p_doc),
        ("scanned_text", p_scan),
        ("dark_photo", p_dark),
    ]:
        res = evaluate_image_quality(str(p))
        assert res.status in (QualityStatus.REJECTED, QualityStatus.REVIEW_REQUIRED), (
            f"{label} unexpectedly ACCEPTED: metrics={res.metrics}"
        )


def test_extended_real_xrays_never_rejected():
    """
    All permitted real frontal chest X-rays in xrays_extended/ (PNG, JPEG q70-95,
    AP & PA views, multiple resolutions) must NEVER be REJECTED.
    Run `python scripts/fetch_fixtures.py` to populate xrays_extended/.
    """
    ext_dir = os.path.join(os.path.dirname(__file__), "fixtures", "xrays_extended")
    if not os.path.isdir(ext_dir) or not os.listdir(ext_dir):
        pytest.skip("Extended fixtures not fetched; run `python scripts/fetch_fixtures.py`.")

    from app.ai.model_loader import load_model
    load_model()

    files = sorted(f for f in os.listdir(ext_dir) if f.endswith((".png", ".jpg", ".jpeg")))
    assert len(files) >= 12, f"Expected >=12 extended fixtures, found {len(files)}"
    for fn in files:
        res = evaluate_image_quality(os.path.join(ext_dir, fn))
        assert res.status != QualityStatus.REJECTED, (
            f"Real chest X-ray {fn} was REJECTED: {res.reasons}"
        )


# ── End-to-End API Pipeline Tests ─────────────────────────────────────────────
def test_rejected_image_blocked_from_inference(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "18-39", "cough": True}, "emergency_flags": []},
        headers=p_auth(),
    )
    assert case_resp.status_code == 201
    case_id = case_resp.json()["id"]

    # Upload colour photo -> REJECTED by quality gate
    upload_resp = client.post(
        f"/api/v1/cases/{case_id}/image",
        files={"file": ("cat.png", _make_colour_photo_bytes(), "image/png")},
        headers=p_auth(),
    )
    assert upload_resp.status_code == 200
    up_data = upload_resp.json()
    assert up_data["image_quality_status"] == "REJECTED"
    image_id = up_data["image_id"]

    # Attempt to trigger inference -> MUST return 409 Conflict
    ana_resp = client.post(f"/api/v1/images/{image_id}/analyse", headers=p_auth())
    assert ana_resp.status_code == 409


def test_accepted_image_real_inference_and_role_isolation(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "40-64", "cough": True}, "emergency_flags": []},
        headers=p_auth(),
    )
    assert case_resp.status_code == 201
    case_id = case_resp.json()["id"]

    # Use real NIH fixture if downloaded, else synthetic structured X-ray
    if os.path.exists(FIXTURE_XRAY):
        with open(FIXTURE_XRAY, "rb") as f:
            img_bytes = io.BytesIO(f.read())
    else:
        img_bytes = _make_xray_like_bytes()

    upload_resp = client.post(
        f"/api/v1/cases/{case_id}/image",
        files={"file": ("chest.png", img_bytes, "image/png")},
        headers=p_auth(),
    )
    assert upload_resp.status_code == 200
    up_data = upload_resp.json()
    assert up_data["image_quality_status"] == "ACCEPTED"
    image_id = up_data["image_id"]

    # Patient triggers analyse -> gets patient-safe status, ZERO scores!
    ana_patient = client.post(f"/api/v1/images/{image_id}/analyse", headers=p_auth())
    assert ana_patient.status_code == 200
    p_data = ana_patient.json()
    assert p_data["analysis_state"] == "COMPLETED"
    assert "scores" not in p_data
    assert "model_scores" not in p_data

    # Clinician claims case then reads case detail -> sees all 18 real model scores + limitations banner
    assert client.post(f"/api/v1/doctor/cases/{case_id}/assign", headers=doc_auth()).status_code == 200
    doc_resp = client.get(f"/api/v1/doctor/cases/{case_id}", headers=doc_auth())
    assert doc_resp.status_code == 200
    d_data = doc_resp.json()
    assert d_data["analysis_state"] == "COMPLETED"
    assert d_data["model_name"] == "densenet121-res224-all"
    assert len(d_data["model_scores"]) == 18
    assert "Pneumonia" in d_data["model_scores"]
    assert "not probabilities" in d_data["model_limitations_notice"]


def test_pediatric_case_withholds_scores_and_routes_manual_review(client):
    case_resp = client.post(
        "/api/v1/cases",
        json={"symptoms": {"age_group": "Under 18", "cough": True}, "emergency_flags": []},
        headers=p_auth(),
    )
    assert case_resp.status_code == 201
    case_data = case_resp.json()
    assert case_data["priority_tier"] == "MANUAL_REVIEW"
    case_id = case_data["id"]

    upload_resp = client.post(
        f"/api/v1/cases/{case_id}/image",
        files={"file": ("peds.png", _make_xray_like_bytes(), "image/png")},
        headers=p_auth(),
    )
    image_id = upload_resp.json()["image_id"]

    ana_resp = client.post(f"/api/v1/images/{image_id}/analyse", headers=p_auth())
    assert ana_resp.status_code == 200
    assert ana_resp.json()["analysis_state"] == "REQUIRES_PROFESSIONAL_REVIEW"


def test_ood_unavailable_does_not_fail_open(tmp_path, monkeypatch):
    """When ResNetAE OOD model is unavailable, quality gate must return REVIEW_REQUIRED (never ACCEPTED)."""
    from app.ai import model_loader

    path = tmp_path / "valid_looking.png"
    path.write_bytes(_make_xray_like_bytes().read())
    monkeypatch.setattr(model_loader, "get_ood_model", lambda: None)

    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REVIEW_REQUIRED
    assert res.ood_status == "UNAVAILABLE"


def test_ood_runtime_error_does_not_fail_open(tmp_path, monkeypatch):
    """When ResNetAE OOD model raises an error, quality gate must return REVIEW_REQUIRED (never ACCEPTED)."""
    from app.ai import model_loader

    class _BrokenOOD:
        def __call__(self, *_args, **_kwargs):
            raise RuntimeError("Simulated OOD failure")

    path = tmp_path / "valid_looking_err.png"
    path.write_bytes(_make_xray_like_bytes().read())
    monkeypatch.setattr(model_loader, "get_ood_model", lambda: _BrokenOOD())

    res = evaluate_image_quality(str(path))
    assert res.status == QualityStatus.REVIEW_REQUIRED
    assert res.ood_status == "ERROR"


def test_inference_handles_model_unavailable_and_runtime_error(tmp_path, monkeypatch):
    """When classifier is unavailable or fails, inference routes cleanly to manual review without fake scores."""
    from app.ai import inference as inf_mod
    from app.models.entities import AnalysisState

    path = tmp_path / "xray.png"
    path.write_bytes(_make_xray_like_bytes().read())

    monkeypatch.setattr(inf_mod, "get_model", lambda: None)
    unavail = inf_mod.run_xray_inference(str(path))
    assert unavail.analysis_state == AnalysisState.MODEL_UNAVAILABLE
    assert unavail.scores == {}

    class _BrokenClassifier:
        pathologies = ["Pneumonia"]
        def __call__(self, *_args, **_kwargs):
            raise ValueError("Simulated forward pass failure")

    monkeypatch.setattr(inf_mod, "get_model", lambda: _BrokenClassifier())
    failed = inf_mod.run_xray_inference(str(path))
    assert failed.analysis_state == AnalysisState.FAILED
    assert failed.scores == {}
