"""RESPONDA Case & Triage Schemas.

CRITICAL RESPONSIBLE-AI REQUIREMENT (PROJECT.md §0, §13, §14):
Patient-facing schemas MUST NOT contain model scores!
Separate Pydantic response models per role.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict
from app.models.entities import PriorityTier, CaseStatus, QualityStatus, AnalysisState


# ── Patient-Facing Case Response (STRICTLY NO AI SCORES) ──────────────────────
class PatientCaseResponse(BaseModel):
    """
    Returned to patients.
    Explicitly contains NO model_scores or raw prediction fields.
    """
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    symptoms: Dict[str, Any]
    emergency_flags: List[str]
    priority_tier: PriorityTier
    priority_reasons: List[str]
    case_status: CaseStatus
    created_at: datetime
    has_image: bool = False
    image_id: Optional[UUID] = None
    image_quality_status: Optional[QualityStatus] = None
    quality_reasons: List[str] = []
    quality_checks: List[Dict[str, Any]] = []
    analysis_status_display: Optional[str] = None


class ReviewCreateRequest(BaseModel):
    review_notes: str
    priority_override: Optional[PriorityTier] = None
    override_reason: Optional[str] = None


class ReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    case_id: UUID
    clinician_id: UUID
    review_notes: str
    priority_override: Optional[PriorityTier] = None
    override_reason: Optional[str] = None
    reviewed_at: datetime


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    actor_id: UUID
    action: str
    resource_type: str
    resource_id: str
    timestamp: datetime
    details: Dict[str, Any] = {}


class ClinicianStatsResponse(BaseModel):
    total_assigned: int
    emergency: int
    priority_review: int
    manual_review: int
    routine: int
    pending_referrals: int
    reviewed_count: int


# ── Clinician-Facing Case Response (Includes Quality & Scores) ───────────────
class ClinicianCaseResponse(BaseModel):
    """
    Returned ONLY to authorised clinicians.
    Includes technical quality results, model metadata, and model scores.
    """
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    patient_display_name: Optional[str] = None
    assigned_clinician_id: Optional[UUID] = None
    symptoms: Dict[str, Any]
    emergency_flags: List[str]
    priority_tier: PriorityTier
    priority_reasons: List[str]
    case_status: CaseStatus
    created_at: datetime

    # Image info
    image_id: Optional[UUID] = None
    quality_status: Optional[QualityStatus] = None
    quality_reasons: List[str] = []

    # AI Model info (Clinician only)
    model_name: Optional[str] = None
    model_version: Optional[str] = None
    preprocessing_version: Optional[str] = None
    analysis_state: Optional[AnalysisState] = None
    model_scores: Optional[Dict[str, float]] = None
    model_limitations_notice: str = (
        "Model scores are from TorchXRayVision DenseNet-121 (adult-trained). "
        "Scores are not probabilities, not clinical diagnoses, and must not be used to reduce priority."
    )

    # Reviews & Audit History
    reviews: List[ReviewResponse] = []
    audit_history: List[AuditLogResponse] = []


class CaseCreateRequest(BaseModel):
    symptoms: Dict[str, Any]
    emergency_flags: List[str] = []
