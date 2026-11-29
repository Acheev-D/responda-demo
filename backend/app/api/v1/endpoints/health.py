"""RESPONDA Backend — GET /api/v1/health endpoint.

Returns application health status and separate availability for both the
TorchXRayVision classifier and the ResNetAE OOD detector.
This endpoint is unauthenticated (required for infrastructure health checks).
"""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from app.ai.model_loader import get_model_state

router = APIRouter()


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model_name: str
    model_pathologies_count: int
    model_load_error: str | None
    ood_detector_loaded: bool
    ood_load_error: str | None
    preprocessing_version: str


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Returns operational status and independent classifier/OOD model availability."""
    state = get_model_state()
    return HealthResponse(
        status="ok",
        model_loaded=state.loaded,
        model_name=state.model_name,
        model_pathologies_count=len(state.pathologies),
        model_load_error=state.load_error,
        ood_detector_loaded=state._ood_loaded,
        ood_load_error=state.ood_load_error,
        preprocessing_version=state.preprocessing_version,
    )
