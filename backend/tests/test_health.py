"""RESPONDA Backend — test for GET /api/v1/health endpoint (Phase 1)."""

import os
import sys

import pytest

# Ensure backend/app is importable
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("SECRET_KEY", "test-secret-key-32chars-xxxxxxxxxx")

from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client():
    from app.main import app
    with TestClient(app) as c:
        yield c


def test_health_returns_200(client):
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200


def test_health_response_shape(client):
    resp = client.get("/api/v1/health")
    data = resp.json()
    assert data["status"] == "ok"
    assert "model_loaded" in data
    assert "model_name" in data
    assert "model_pathologies_count" in data
    assert "preprocessing_version" in data
    # model_load_error may be None (success) or a string (failure) — both are valid
    assert data.get("model_load_error") is None or isinstance(data["model_load_error"], str)


def test_health_model_name(client):
    resp = client.get("/api/v1/health")
    data = resp.json()
    assert data["model_name"] == "densenet121-res224-all"


def test_health_preprocessing_version(client):
    resp = client.get("/api/v1/health")
    data = resp.json()
    assert data["preprocessing_version"] == "torchxrayvision-v1-normalize255-centercrop-resize224"


def test_health_no_auth_required(client):
    """Health endpoint must be accessible without authentication."""
    resp = client.get("/api/v1/health")
    # Must NOT return 401 or 403
    assert resp.status_code not in (401, 403)
