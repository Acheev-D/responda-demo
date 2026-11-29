"""RESPONDA Database Entities — SQLModel schema definitions.

All models use UUID primary keys and timezone-aware UTC timestamps per PROJECT.md §12.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from sqlmodel import Column, Field, JSON, SQLModel


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class UserRole(str, Enum):
    PATIENT = "patient"
    CLINICIAN = "clinician"
    ASHA = "asha"
    ADMIN = "admin"


class ConsentScope(str, Enum):
    RESPIRATORY = "respiratory"
    WELLNESS = "wellness"
    ALL = "all"


class ConsentStatus(str, Enum):
    GRANTED = "GRANTED"
    REVOKED = "REVOKED"


class PriorityTier(str, Enum):
    EMERGENCY = "EMERGENCY"
    PRIORITY_REVIEW = "PRIORITY_REVIEW"
    MANUAL_REVIEW = "MANUAL_REVIEW"
    ROUTINE = "ROUTINE"


class CaseStatus(str, Enum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    REVIEWED = "REVIEWED"
    REFERRED = "REFERRED"
    CLOSED = "CLOSED"


class QualityStatus(str, Enum):
    ACCEPTED = "ACCEPTED"
    REVIEW_REQUIRED = "REVIEW_REQUIRED"
    REJECTED = "REJECTED"


class AnalysisState(str, Enum):
    COMPLETED = "COMPLETED"
    REQUIRES_PROFESSIONAL_REVIEW = "REQUIRES_PROFESSIONAL_REVIEW"
    IMAGE_QUALITY_INSUFFICIENT = "IMAGE_QUALITY_INSUFFICIENT"
    MODEL_UNAVAILABLE = "MODEL_UNAVAILABLE"
    FAILED = "FAILED"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class ReferralStatus(str, Enum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    REFERRED = "REFERRED"
    APPOINTMENT_SCHEDULED = "APPOINTMENT_SCHEDULED"
    COMPLETED = "COMPLETED"
    CLOSED = "CLOSED"


# ── Table Models ──────────────────────────────────────────────────────────────

class User(SQLModel, table=True):
    __tablename__ = "users"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    email: str = Field(unique=True, index=True, nullable=False)
    hashed_password: str = Field(nullable=False)
    display_name: str = Field(nullable=False)
    role: UserRole = Field(default=UserRole.PATIENT, nullable=False)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class Consent(SQLModel, table=True):
    __tablename__ = "consents"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    scope: ConsentScope = Field(default=ConsentScope.RESPIRATORY, nullable=False)
    consent_status: ConsentStatus = Field(default=ConsentStatus.GRANTED, nullable=False)
    granted_at: datetime = Field(default_factory=utc_now, nullable=False)
    revoked_at: Optional[datetime] = Field(default=None)


class Case(SQLModel, table=True):
    __tablename__ = "cases"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    assigned_clinician_id: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id", index=True)
    symptoms: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    emergency_flags: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    priority_tier: PriorityTier = Field(default=PriorityTier.ROUTINE, nullable=False, index=True)
    priority_reasons: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    case_status: CaseStatus = Field(default=CaseStatus.SUBMITTED, nullable=False, index=True)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class Image(SQLModel, table=True):
    __tablename__ = "images"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    case_id: uuid.UUID = Field(foreign_key="cases.id", index=True, nullable=False)
    storage_path: str = Field(nullable=False)
    file_type: str = Field(nullable=False)
    file_size: int = Field(nullable=False)
    quality_status: QualityStatus = Field(default=QualityStatus.REVIEW_REQUIRED, nullable=False)
    quality_reasons: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    uploaded_at: datetime = Field(default_factory=utc_now, nullable=False)


class Analysis(SQLModel, table=True):
    __tablename__ = "analyses"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    image_id: uuid.UUID = Field(foreign_key="images.id", index=True, nullable=False)
    model_name: str = Field(default="densenet121-res224-all", nullable=False)
    model_version: str = Field(default="1.5.7", nullable=False)
    preprocessing_version: str = Field(
        default="torchxrayvision-v1-normalize255-centercrop-resize224", nullable=False
    )
    scores: Dict[str, float] = Field(default_factory=dict, sa_column=Column(JSON))
    stability_status: str = Field(default="NOT_EVALUATED")
    analysis_state: AnalysisState = Field(default=AnalysisState.COMPLETED, nullable=False)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class Review(SQLModel, table=True):
    __tablename__ = "reviews"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    case_id: uuid.UUID = Field(foreign_key="cases.id", index=True, nullable=False)
    clinician_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    review_notes: str = Field(default="", nullable=False)
    priority_override: Optional[PriorityTier] = Field(default=None)
    override_reason: Optional[str] = Field(default=None)
    reviewed_at: datetime = Field(default_factory=utc_now, nullable=False)


class Referral(SQLModel, table=True):
    __tablename__ = "referrals"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    case_id: uuid.UUID = Field(foreign_key="cases.id", index=True, nullable=False)
    created_by: uuid.UUID = Field(foreign_key="users.id", nullable=False)
    status: ReferralStatus = Field(default=ReferralStatus.SUBMITTED, nullable=False, index=True)
    destination: str = Field(nullable=False)
    appointment_at: Optional[datetime] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)
    updated_at: datetime = Field(default_factory=utc_now, nullable=False)


class ReferralEvent(SQLModel, table=True):
    __tablename__ = "referral_events"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    referral_id: uuid.UUID = Field(foreign_key="referrals.id", index=True, nullable=False)
    status: ReferralStatus = Field(nullable=False)
    actor_id: uuid.UUID = Field(foreign_key="users.id", nullable=False)
    event_time: datetime = Field(default_factory=utc_now, nullable=False)
    note: Optional[str] = Field(default=None)


class WellnessEntry(SQLModel, table=True):
    __tablename__ = "wellness_entries"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    entry_type: str = Field(default="mood", nullable=False)
    answers: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    score: Optional[int] = Field(default=None)
    shared: bool = Field(default=False, nullable=False)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class AuditLog(SQLModel, table=True):
    __tablename__ = "audit_logs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    actor_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    action: str = Field(nullable=False)
    resource_type: str = Field(nullable=False)
    resource_id: str = Field(nullable=False)
    timestamp: datetime = Field(default_factory=utc_now, nullable=False)
    details: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))


# ── RESPONDA Community Care Entities (ASHA Mode, Multi-Condition & Sync) ──────

class CommunityCondition(str, Enum):
    RESPIRATORY = "respiratory"
    SKIN = "skin"
    EYE = "eye"


class UrgencyTier(str, Enum):
    EMERGENCY = "EMERGENCY"
    URGENT = "URGENT"
    ROUTINE = "ROUTINE"
    MANUAL_REVIEW = "MANUAL_REVIEW"


class CommunityReferralStatus(str, Enum):
    DRAFT = "DRAFT"
    CREATED = "CREATED"
    PENDING_SYNC = "PENDING_SYNC"
    SENT = "SENT"
    AWAITING_REVIEW = "AWAITING_REVIEW"
    VISIT_RECORDED = "VISIT_RECORDED"
    FOLLOW_UP_REQUIRED = "FOLLOW_UP_REQUIRED"
    COMPLETED = "COMPLETED"


class CommunityPatient(SQLModel, table=True):
    __tablename__ = "community_patients"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    asha_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    display_name: str = Field(nullable=False)
    age_group: str = Field(default="18-39", nullable=False)
    village_or_ward: str = Field(default="", nullable=False)
    consent_granted: bool = Field(default=True, nullable=False)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class CommunityAssessment(SQLModel, table=True):
    __tablename__ = "community_assessments"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    client_local_id: str = Field(unique=True, index=True, nullable=False)
    asha_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    community_patient_id: Optional[uuid.UUID] = Field(
        default=None, foreign_key="community_patients.id", index=True
    )
    condition: CommunityCondition = Field(nullable=False, index=True)
    protocol_version: str = Field(default="v1.0-demo", nullable=False)
    answers: Dict[str, Any] = Field(default_factory=dict, sa_column=Column(JSON))
    urgency_tier: UrgencyTier = Field(default=UrgencyTier.MANUAL_REVIEW, nullable=False)
    urgency_reasons: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    recommended_facility_level: str = Field(default="PHC", nullable=False)
    photo_path: Optional[str] = Field(default=None)
    sync_status: str = Field(default="SYNCED", nullable=False)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)
    synced_at: datetime = Field(default_factory=utc_now, nullable=False)


class CommunityReferral(SQLModel, table=True):
    __tablename__ = "community_referrals"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    assessment_id: uuid.UUID = Field(foreign_key="community_assessments.id", index=True, nullable=False)
    patient_name: str = Field(nullable=False)
    originating_asha_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    assigned_clinician_id: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id", index=True)
    urgency_tier: UrgencyTier = Field(nullable=False)
    summary: str = Field(default="", nullable=False)
    recommended_facility: str = Field(default="Primary Health Centre (PHC)", nullable=False)
    status: CommunityReferralStatus = Field(
        default=CommunityReferralStatus.SENT, nullable=False, index=True
    )
    clinician_feedback: Optional[str] = Field(default=None)
    follow_up_date: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)
    updated_at: datetime = Field(default_factory=utc_now, nullable=False)


# ── Patient Portal Entities (Profile, Smart Symptom Assistant, Appointments, Emergency Contacts) ──

class AssessmentCategory(str, Enum):
    SKIN = "skin"
    EYE = "eye"
    WOUND = "wound"
    RESPIRATORY = "respiratory"
    GENERAL = "general"


class PatientRiskLevel(str, Enum):
    LOW_RISK = "LOW_RISK"
    MODERATE_RISK = "MODERATE_RISK"
    HIGH_RISK = "HIGH_RISK"


class AppointmentStatus(str, Enum):
    REQUESTED = "REQUESTED"
    CONFIRMED = "CONFIRMED"
    RESCHEDULED = "RESCHEDULED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class PatientProfile(SQLModel, table=True):
    __tablename__ = "patient_profiles"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", unique=True, index=True, nullable=False)
    age: Optional[int] = Field(default=None)
    sex: Optional[str] = Field(default=None)
    blood_group: Optional[str] = Field(default=None)
    allergies: str = Field(default="", nullable=False)
    chronic_conditions: str = Field(default="", nullable=False)
    city_or_village: str = Field(default="", nullable=False)
    preferred_language: str = Field(default="en", nullable=False)
    updated_at: datetime = Field(default_factory=utc_now, nullable=False)


class SymptomAssessment(SQLModel, table=True):
    __tablename__ = "symptom_assessments"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    category: AssessmentCategory = Field(nullable=False, index=True)
    language: str = Field(default="en", nullable=False)
    symptoms: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    duration: str = Field(default="", nullable=False)
    severity: str = Field(default="mild", nullable=False)
    medical_history: str = Field(default="", nullable=False)
    warning_signs: List[str] = Field(default_factory=list, sa_column=Column(JSON))
    risk_level: PatientRiskLevel = Field(default=PatientRiskLevel.LOW_RISK, nullable=False)
    clinician_review_required: bool = Field(default=False, nullable=False)
    emergency_override: bool = Field(default=False, nullable=False)
    explanation: str = Field(default="", nullable=False)
    recommended_next_step: str = Field(default="", nullable=False)
    photo_path: Optional[str] = Field(default=None)
    clinician_notes: Optional[str] = Field(default=None)
    reviewed_by: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id")
    created_at: datetime = Field(default_factory=utc_now, nullable=False)


class Appointment(SQLModel, table=True):
    __tablename__ = "appointments"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    clinician_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    clinician_name: str = Field(nullable=False)
    appointment_date: str = Field(nullable=False)
    time_slot: str = Field(nullable=False)
    reason: str = Field(default="", nullable=False)
    status: AppointmentStatus = Field(default=AppointmentStatus.REQUESTED, nullable=False, index=True)
    notes: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)
    updated_at: datetime = Field(default_factory=utc_now, nullable=False)


class EmergencyContact(SQLModel, table=True):
    __tablename__ = "emergency_contacts"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True, index=True)
    patient_id: uuid.UUID = Field(foreign_key="users.id", index=True, nullable=False)
    name: str = Field(nullable=False)
    relationship: str = Field(default="Family", nullable=False)
    phone: str = Field(nullable=False)
    is_primary: bool = Field(default=False, nullable=False)
    created_at: datetime = Field(default_factory=utc_now, nullable=False)
