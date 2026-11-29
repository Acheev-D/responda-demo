"""RESPONDA Community Care Endpoints (ASHA Mode, Multi-Condition, Offline Sync & Referrals)."""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import Session, select

from app.api.deps import get_current_user, require_asha, require_clinician
from app.core.db import get_session
from app.models.entities import (
    CommunityAssessment,
    CommunityCondition,
    CommunityPatient,
    CommunityReferral,
    CommunityReferralStatus,
    UrgencyTier,
    User,
    UserRole,
)
from app.services.audit_service import record_audit_log
from app.services.community_protocols import COMMUNITY_PROTOCOLS, evaluate_community_protocol
from app.services.image_service import process_and_save_upload

router = APIRouter()


class CommunityPatientCreate(BaseModel):
    display_name: str = Field(min_length=2, max_length=100)
    age_group: str = Field(default="18-39", max_length=30)
    village_or_ward: str = Field(default="", max_length=100)
    consent_granted: bool = True


class CommunityPatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    display_name: str
    age_group: str
    village_or_ward: str
    consent_granted: bool
    created_at: datetime


class CommunityAssessmentSyncRequest(BaseModel):
    client_local_id: str = Field(min_length=4, max_length=100)
    community_patient_id: Optional[UUID] = None
    patient_name: str = Field(default="Community Patient", max_length=100)
    condition: CommunityCondition
    protocol_version: str = "v1.0-demo"
    answers: Dict[str, Any] = Field(default_factory=dict)
    create_referral: bool = True
    recommended_facility: Optional[str] = None
    created_at_client: Optional[datetime] = None


class CommunityAssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    client_local_id: str
    asha_id: UUID
    community_patient_id: Optional[UUID] = None
    condition: CommunityCondition
    protocol_version: str
    answers: Dict[str, Any]
    urgency_tier: UrgencyTier
    urgency_reasons: List[str]
    recommended_facility_level: str
    has_photo: bool = False
    sync_status: str
    created_at: datetime
    synced_at: datetime
    referral_id: Optional[UUID] = None


class CommunityReferralResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    assessment_id: UUID
    patient_name: str
    originating_asha_id: UUID
    assigned_clinician_id: Optional[UUID] = None
    urgency_tier: UrgencyTier
    summary: str
    recommended_facility: str
    status: CommunityReferralStatus
    clinician_feedback: Optional[str] = None
    follow_up_date: Optional[str] = None
    condition: Optional[CommunityCondition] = None
    has_photo: bool = False
    answers: Dict[str, Any] = Field(default_factory=dict)
    urgency_reasons: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class CommunityReferralUpdate(BaseModel):
    status: Optional[CommunityReferralStatus] = None
    clinician_feedback: Optional[str] = None
    follow_up_date: Optional[str] = None


@router.get("/protocols")
async def list_community_protocols() -> Dict[str, Any]:
    """Return versioned bilingual questionnaire protocols (cacheable offline by PWA)."""
    return {
        "protocols": COMMUNITY_PROTOCOLS,
        "clinical_status": "DEMONSTRATION_ONLY",
    }


@router.get("/asha/stats")
async def get_asha_stats(
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> Dict[str, int]:
    """Return real counts for the authenticated ASHA worker."""
    assessments = db.exec(
        select(CommunityAssessment).where(CommunityAssessment.asha_id == current_user.id)
    ).all()
    referrals = db.exec(
        select(CommunityReferral).where(CommunityReferral.originating_asha_id == current_user.id)
    ).all()
    patients = db.exec(
        select(CommunityPatient).where(CommunityPatient.asha_id == current_user.id)
    ).all()
    return {
        "saved_assessments": len(assessments),
        "referrals_created": len(referrals),
        "follow_ups_due": sum(
            1 for r in referrals if r.status == CommunityReferralStatus.FOLLOW_UP_REQUIRED
        ),
        "registered_patients": len(patients),
    }


@router.get("/patients", response_model=List[CommunityPatientResponse])
async def list_community_patients(
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> List[CommunityPatientResponse]:
    rows = db.exec(
        select(CommunityPatient)
        .where(CommunityPatient.asha_id == current_user.id)
        .order_by(CommunityPatient.created_at.desc())
    ).all()
    return [CommunityPatientResponse.model_validate(r) for r in rows]


@router.post("/patients", response_model=CommunityPatientResponse, status_code=status.HTTP_201_CREATED)
async def create_community_patient(
    payload: CommunityPatientCreate,
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> CommunityPatientResponse:
    if not payload.consent_granted:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient consent is required before registering community assessment records.",
        )
    patient = CommunityPatient(
        asha_id=current_user.id,
        display_name=payload.display_name.strip(),
        age_group=payload.age_group.strip(),
        village_or_ward=payload.village_or_ward.strip(),
        consent_granted=True,
    )
    db.add(patient)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="COMMUNITY_PATIENT_REGISTERED",
        resource_type="community_patient",
        resource_id=str(patient.id),
    )
    db.commit()
    db.refresh(patient)
    return CommunityPatientResponse.model_validate(patient)


@router.get("/assessments", response_model=List[CommunityAssessmentResponse])
async def list_community_assessments(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> List[CommunityAssessmentResponse]:
    rows = db.exec(
        select(CommunityAssessment)
        .where(CommunityAssessment.asha_id == current_user.id)
        .order_by(CommunityAssessment.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    out: List[CommunityAssessmentResponse] = []
    for a in rows:
        ref = db.exec(
            select(CommunityReferral).where(CommunityReferral.assessment_id == a.id)
        ).first()
        out.append(
            CommunityAssessmentResponse(
                id=a.id,
                client_local_id=a.client_local_id,
                asha_id=a.asha_id,
                community_patient_id=a.community_patient_id,
                condition=a.condition,
                protocol_version=a.protocol_version,
                answers=a.answers,
                urgency_tier=a.urgency_tier,
                urgency_reasons=a.urgency_reasons,
                recommended_facility_level=a.recommended_facility_level,
                has_photo=bool(a.photo_path),
                sync_status=a.sync_status,
                created_at=a.created_at,
                synced_at=a.synced_at,
                referral_id=ref.id if ref else None,
            )
        )
    return out


@router.post("/assessments", response_model=CommunityAssessmentResponse, status_code=status.HTTP_201_CREATED)
async def create_or_sync_assessment(
    payload: CommunityAssessmentSyncRequest,
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> CommunityAssessmentResponse:
    """
    Idempotent creation/sync of a community assessment.
    If `client_local_id` already exists for this ASHA worker, returns the existing record
    to prevent duplicate submissions during offline reconnection retries.
    """
    existing = db.exec(
        select(CommunityAssessment).where(
            CommunityAssessment.client_local_id == payload.client_local_id
        )
    ).first()
    if existing:
        if existing.asha_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden.")
        ref = db.exec(
            select(CommunityReferral).where(CommunityReferral.assessment_id == existing.id)
        ).first()
        return CommunityAssessmentResponse(
            id=existing.id,
            client_local_id=existing.client_local_id,
            asha_id=existing.asha_id,
            community_patient_id=existing.community_patient_id,
            condition=existing.condition,
            protocol_version=existing.protocol_version,
            answers=existing.answers,
            urgency_tier=existing.urgency_tier,
            urgency_reasons=existing.urgency_reasons,
            recommended_facility_level=existing.recommended_facility_level,
            has_photo=bool(existing.photo_path),
            sync_status=existing.sync_status,
            created_at=existing.created_at,
            synced_at=existing.synced_at,
            referral_id=ref.id if ref else None,
        )

    tier, reasons, facility_level = evaluate_community_protocol(payload.condition, payload.answers)
    assessment = CommunityAssessment(
        client_local_id=payload.client_local_id,
        asha_id=current_user.id,
        community_patient_id=payload.community_patient_id,
        condition=payload.condition,
        protocol_version=payload.protocol_version,
        answers=payload.answers,
        urgency_tier=tier,
        urgency_reasons=reasons,
        recommended_facility_level=facility_level,
        sync_status="SYNCED",
        created_at=payload.created_at_client or datetime.now(timezone.utc),
        synced_at=datetime.now(timezone.utc),
    )
    db.add(assessment)
    db.flush()

    referral_id = None
    if payload.create_referral:
        patient_label = payload.patient_name.strip() or "Community Patient"
        if payload.community_patient_id:
            cp = db.get(CommunityPatient, payload.community_patient_id)
            if cp and cp.asha_id == current_user.id:
                patient_label = cp.display_name
        ref = CommunityReferral(
            assessment_id=assessment.id,
            patient_name=patient_label,
            originating_asha_id=current_user.id,
            urgency_tier=tier,
            summary="; ".join(reasons),
            recommended_facility=payload.recommended_facility or facility_level,
            status=CommunityReferralStatus.SENT,
        )
        db.add(ref)
        db.flush()
        referral_id = ref.id

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="COMMUNITY_ASSESSMENT_SYNCED",
        resource_type="community_assessment",
        resource_id=str(assessment.id),
        details={"condition": payload.condition.value, "urgency_tier": tier.value},
    )
    db.commit()
    db.refresh(assessment)

    return CommunityAssessmentResponse(
        id=assessment.id,
        client_local_id=assessment.client_local_id,
        asha_id=assessment.asha_id,
        community_patient_id=assessment.community_patient_id,
        condition=assessment.condition,
        protocol_version=assessment.protocol_version,
        answers=assessment.answers,
        urgency_tier=assessment.urgency_tier,
        urgency_reasons=assessment.urgency_reasons,
        recommended_facility_level=assessment.recommended_facility_level,
        has_photo=bool(assessment.photo_path),
        sync_status=assessment.sync_status,
        created_at=assessment.created_at,
        synced_at=assessment.synced_at,
        referral_id=referral_id,
    )


@router.post("/assessments/{assessment_id}/photo", response_model=CommunityAssessmentResponse)
async def upload_community_photo(
    assessment_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_asha),
    db: Session = Depends(get_session),
) -> CommunityAssessmentResponse:
    """Attach sanitized supporting photograph (EXIF stripped, UUID filename; never sent to chest X-ray AI)."""
    assessment = db.get(CommunityAssessment, assessment_id)
    if not assessment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")
    if assessment.asha_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    storage_path, _mime, _size = await process_and_save_upload(file)
    assessment.photo_path = storage_path
    db.add(assessment)
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="COMMUNITY_PHOTO_UPLOADED",
        resource_type="community_assessment",
        resource_id=str(assessment.id),
    )
    db.commit()
    db.refresh(assessment)
    ref = db.exec(
        select(CommunityReferral).where(CommunityReferral.assessment_id == assessment.id)
    ).first()
    return CommunityAssessmentResponse(
        id=assessment.id,
        client_local_id=assessment.client_local_id,
        asha_id=assessment.asha_id,
        community_patient_id=assessment.community_patient_id,
        condition=assessment.condition,
        protocol_version=assessment.protocol_version,
        answers=assessment.answers,
        urgency_tier=assessment.urgency_tier,
        urgency_reasons=assessment.urgency_reasons,
        recommended_facility_level=assessment.recommended_facility_level,
        has_photo=True,
        sync_status=assessment.sync_status,
        created_at=assessment.created_at,
        synced_at=assessment.synced_at,
        referral_id=ref.id if ref else None,
    )


@router.get("/images/{assessment_id}")
async def stream_community_photo(
    assessment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """Authorized streaming of supporting community photo (originating ASHA or assigned clinician only)."""
    assessment = db.get(CommunityAssessment, assessment_id)
    if not assessment or not assessment.photo_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found")

    if current_user.role == UserRole.ASHA:
        if assessment.asha_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")
    elif current_user.role == UserRole.CLINICIAN:
        ref = db.exec(
            select(CommunityReferral).where(CommunityReferral.assessment_id == assessment.id)
        ).first()
        if not ref or ref.assigned_clinician_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: claim the community referral before viewing supporting photos.",
            )
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    if not os.path.isfile(assessment.photo_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found on storage")
    return FileResponse(assessment.photo_path, headers={"Cache-Control": "private, no-store"})


@router.get("/referrals", response_model=List[CommunityReferralResponse])
async def list_community_referrals(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> List[CommunityReferralResponse]:
    """List community referrals scoped by role."""
    if current_user.role == UserRole.ASHA:
        refs = db.exec(
            select(CommunityReferral)
            .where(CommunityReferral.originating_asha_id == current_user.id)
            .order_by(CommunityReferral.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    elif current_user.role == UserRole.CLINICIAN:
        refs = db.exec(
            select(CommunityReferral)
            .where(
                (CommunityReferral.assigned_clinician_id == current_user.id)
                | (CommunityReferral.assigned_clinician_id == None)  # noqa: E711
            )
            .order_by(CommunityReferral.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    results: List[CommunityReferralResponse] = []
    for r in refs:
        a = db.get(CommunityAssessment, r.assessment_id)
        is_assigned_or_asha = (
            current_user.role == UserRole.ASHA or r.assigned_clinician_id == current_user.id
        )
        results.append(
            CommunityReferralResponse(
                id=r.id,
                assessment_id=r.assessment_id,
                patient_name=r.patient_name,
                originating_asha_id=r.originating_asha_id,
                assigned_clinician_id=r.assigned_clinician_id,
                urgency_tier=r.urgency_tier,
                summary=r.summary,
                recommended_facility=r.recommended_facility,
                status=r.status,
                clinician_feedback=r.clinician_feedback,
                follow_up_date=r.follow_up_date,
                condition=a.condition if a else None,
                has_photo=bool(a and a.photo_path),
                answers=a.answers if (a and is_assigned_or_asha) else {},
                urgency_reasons=a.urgency_reasons if a else [],
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
        )
    return results


@router.post("/referrals/{referral_id}/claim", response_model=CommunityReferralResponse)
async def claim_community_referral(
    referral_id: UUID,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> CommunityReferralResponse:
    ref = db.get(CommunityReferral, referral_id)
    if not ref:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referral not found")
    if ref.assigned_clinician_id is not None and ref.assigned_clinician_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Already assigned to another clinician")

    if ref.assigned_clinician_id is None:
        ref.assigned_clinician_id = current_user.id
        if ref.status == CommunityReferralStatus.SENT:
            ref.status = CommunityReferralStatus.AWAITING_REVIEW
        ref.updated_at = datetime.now(timezone.utc)
        db.add(ref)
        record_audit_log(
            db,
            actor_id=current_user.id,
            action="COMMUNITY_REFERRAL_CLAIMED",
            resource_type="community_referral",
            resource_id=str(ref.id),
        )
        db.commit()
        db.refresh(ref)

    a = db.get(CommunityAssessment, ref.assessment_id)
    return CommunityReferralResponse(
        id=ref.id,
        assessment_id=ref.assessment_id,
        patient_name=ref.patient_name,
        originating_asha_id=ref.originating_asha_id,
        assigned_clinician_id=ref.assigned_clinician_id,
        urgency_tier=ref.urgency_tier,
        summary=ref.summary,
        recommended_facility=ref.recommended_facility,
        status=ref.status,
        clinician_feedback=ref.clinician_feedback,
        follow_up_date=ref.follow_up_date,
        condition=a.condition if a else None,
        has_photo=bool(a and a.photo_path),
        answers=a.answers if a else {},
        urgency_reasons=a.urgency_reasons if a else [],
        created_at=ref.created_at,
        updated_at=ref.updated_at,
    )


@router.patch("/referrals/{referral_id}", response_model=CommunityReferralResponse)
async def update_community_referral(
    referral_id: UUID,
    payload: CommunityReferralUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> CommunityReferralResponse:
    ref = db.get(CommunityReferral, referral_id)
    if not ref:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referral not found")

    if current_user.role == UserRole.CLINICIAN:
        if ref.assigned_clinician_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Claim this referral before updating.")
    elif current_user.role == UserRole.ASHA:
        if ref.originating_asha_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    if payload.status is not None:
        ref.status = payload.status
    if payload.clinician_feedback is not None and current_user.role == UserRole.CLINICIAN:
        ref.clinician_feedback = payload.clinician_feedback.strip()
    if payload.follow_up_date is not None:
        ref.follow_up_date = payload.follow_up_date.strip()
    ref.updated_at = datetime.now(timezone.utc)
    db.add(ref)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="COMMUNITY_REFERRAL_UPDATED",
        resource_type="community_referral",
        resource_id=str(ref.id),
        details={"status": ref.status.value},
    )
    db.commit()
    db.refresh(ref)

    a = db.get(CommunityAssessment, ref.assessment_id)
    return CommunityReferralResponse(
        id=ref.id,
        assessment_id=ref.assessment_id,
        patient_name=ref.patient_name,
        originating_asha_id=ref.originating_asha_id,
        assigned_clinician_id=ref.assigned_clinician_id,
        urgency_tier=ref.urgency_tier,
        summary=ref.summary,
        recommended_facility=ref.recommended_facility,
        status=ref.status,
        clinician_feedback=ref.clinician_feedback,
        follow_up_date=ref.follow_up_date,
        condition=a.condition if a else None,
        has_photo=bool(a and a.photo_path),
        answers=a.answers if a else {},
        urgency_reasons=a.urgency_reasons if a else [],
        created_at=ref.created_at,
        updated_at=ref.updated_at,
    )
