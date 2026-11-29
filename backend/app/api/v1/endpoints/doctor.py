"""RESPONDA Clinician Queue, Stats, Assignment, and Case Detail Endpoints.

GET  /api/v1/doctor/stats
GET  /api/v1/doctor/queue
POST /api/v1/doctor/cases/{id}/assign
GET  /api/v1/doctor/cases/{id}
GET  /api/v1/doctor/activity
"""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, select
from app.api.deps import check_active_consent, require_clinician
from app.core.db import get_session
from app.models.entities import (
    Analysis,
    AuditLog,
    Case,
    CaseStatus,
    ConsentScope,
    Image,
    PriorityTier,
    Referral,
    ReferralStatus,
    Review,
    User,
)
from app.schemas.cases import (
    AuditLogResponse,
    ClinicianCaseResponse,
    ClinicianStatsResponse,
    ReviewResponse,
)
from app.services.audit_service import record_audit_log
from app.services.priority_rules import TIER_RANK

router = APIRouter()


def _build_clinician_case_response(case: Case, db: Session) -> ClinicianCaseResponse:
    patient = db.get(User, case.patient_id)
    img_stmt = select(Image).where(Image.case_id == case.id)
    image = db.exec(img_stmt).first()

    analysis = None
    if image:
        analysis_stmt = (
            select(Analysis)
            .where(Analysis.image_id == image.id)
            .order_by(Analysis.created_at.desc())
        )
        analysis = db.exec(analysis_stmt).first()

    reviews_stmt = (
        select(Review)
        .where(Review.case_id == case.id)
        .order_by(Review.reviewed_at.desc())
    )
    reviews = [ReviewResponse.model_validate(r) for r in db.exec(reviews_stmt).all()]

    audit_stmt = (
        select(AuditLog)
        .where(AuditLog.resource_id == str(case.id))
        .order_by(AuditLog.timestamp.desc())
    )
    audits = [AuditLogResponse.model_validate(a) for a in db.exec(audit_stmt).all()]

    return ClinicianCaseResponse(
        id=case.id,
        patient_id=case.patient_id,
        patient_display_name=patient.display_name if patient else "Unknown Patient",
        assigned_clinician_id=case.assigned_clinician_id,
        symptoms=case.symptoms,
        emergency_flags=case.emergency_flags,
        priority_tier=case.priority_tier,
        priority_reasons=case.priority_reasons,
        case_status=case.case_status,
        created_at=case.created_at,
        image_id=image.id if image else None,
        quality_status=image.quality_status if image else None,
        quality_reasons=image.quality_reasons if image else [],
        model_name=analysis.model_name if analysis else None,
        model_version=analysis.model_version if analysis else None,
        preprocessing_version=analysis.preprocessing_version if analysis else None,
        analysis_state=analysis.analysis_state if analysis else None,
        model_scores=analysis.scores if analysis else None,
        reviews=reviews,
        audit_history=audits,
    )


@router.get("/stats", response_model=ClinicianStatsResponse)
async def get_clinician_stats(
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ClinicianStatsResponse:
    """Return dashboard counts per priority tier and pending referrals."""
    statement = select(Case).where(
        (Case.assigned_clinician_id == current_user.id)
        | (Case.assigned_clinician_id == None)  # noqa: E711
    )
    cases = [
        c for c in db.exec(statement).all()
        if check_active_consent(c.patient_id, ConsentScope.RESPIRATORY, db)
    ]

    pending_ref_stmt = (
        select(Referral)
        .where(Referral.created_by == current_user.id)
        .where(Referral.status.in_([ReferralStatus.SUBMITTED, ReferralStatus.UNDER_REVIEW, ReferralStatus.REFERRED]))
    )
    pending_referrals = len(db.exec(pending_ref_stmt).all())

    return ClinicianStatsResponse(
        total_assigned=sum(1 for c in cases if c.assigned_clinician_id == current_user.id),
        emergency=sum(1 for c in cases if c.priority_tier == PriorityTier.EMERGENCY),
        priority_review=sum(1 for c in cases if c.priority_tier == PriorityTier.PRIORITY_REVIEW),
        manual_review=sum(1 for c in cases if c.priority_tier == PriorityTier.MANUAL_REVIEW),
        routine=sum(1 for c in cases if c.priority_tier == PriorityTier.ROUTINE),
        pending_referrals=pending_referrals,
        reviewed_count=sum(
            1
            for c in cases
            if c.assigned_clinician_id == current_user.id
            and c.case_status in (CaseStatus.REVIEWED, CaseStatus.REFERRED, CaseStatus.CLOSED)
        ),
    )


@router.get("/queue", response_model=List[ClinicianCaseResponse])
async def get_clinician_queue(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> List[ClinicianCaseResponse]:
    """
    Retrieve clinical triage queue: cases assigned to this clinician plus unassigned queue items.
    Note: Unassigned queue items must be claimed via POST /doctor/cases/{id}/assign before
    viewing clinical detail or medical images.
    """
    statement = (
        select(Case)
        .where(
            (Case.assigned_clinician_id == current_user.id)
            | (Case.assigned_clinician_id == None)  # noqa: E711
        )
        .order_by(Case.created_at.asc())
    )
    cases = [
        c for c in db.exec(statement).all()
        if check_active_consent(c.patient_id, ConsentScope.RESPIRATORY, db)
    ]

    cases.sort(key=lambda c: (-TIER_RANK[c.priority_tier], c.created_at.timestamp()))
    sliced = cases[offset : offset + limit]
    return [_build_clinician_case_response(c, db) for c in sliced]


@router.post("/cases/{case_id}/assign", response_model=ClinicianCaseResponse)
async def assign_case_to_self(
    case_id: UUID,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ClinicianCaseResponse:
    """Claim an unassigned case from the queue so this clinician can review its images and details."""
    case = db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    if case.assigned_clinician_id is not None and case.assigned_clinician_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: this case is already assigned to another clinician.",
        )

    if not check_active_consent(case.patient_id, ConsentScope.RESPIRATORY, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient has revoked consent for clinical review.",
        )

    if case.assigned_clinician_id is None:
        case.assigned_clinician_id = current_user.id
        if case.case_status == CaseStatus.SUBMITTED:
            case.case_status = CaseStatus.UNDER_REVIEW
        db.add(case)
        record_audit_log(
            db,
            actor_id=current_user.id,
            action="CASE_ASSIGNED",
            resource_type="case",
            resource_id=str(case.id),
            details={"clinician_name": current_user.display_name},
        )
        db.commit()
        db.refresh(case)

    return _build_clinician_case_response(case, db)


@router.get("/cases/{case_id}", response_model=ClinicianCaseResponse)
async def get_clinician_case(
    case_id: UUID,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ClinicianCaseResponse:
    """
    Retrieve full case details for the assigned clinician ONLY.
    Unassigned cases (assigned_clinician_id is None) are denied until explicitly claimed.
    """
    case = db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    if case.assigned_clinician_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: case is not assigned to you.",
        )

    if not check_active_consent(case.patient_id, ConsentScope.RESPIRATORY, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Patient has revoked consent for clinical review.",
        )

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="CASE_ACCESSED",
        resource_type="case",
        resource_id=str(case.id),
        details={"clinician_name": current_user.display_name},
    )
    db.commit()

    return _build_clinician_case_response(case, db)


@router.get("/activity", response_model=List[AuditLogResponse])
async def get_clinician_activity(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> List[AuditLogResponse]:
    """Retrieve audit log events authored by this clinician or on their assigned cases."""
    assigned_case_ids = {
        str(c.id)
        for c in db.exec(
            select(Case).where(Case.assigned_clinician_id == current_user.id)
        ).all()
    }
    all_logs = db.exec(select(AuditLog).order_by(AuditLog.timestamp.desc())).all()
    scoped = [
        AuditLogResponse.model_validate(log)
        for log in all_logs
        if log.actor_id == current_user.id or log.resource_id in assigned_case_ids
    ]
    return scoped[offset : offset + limit]
