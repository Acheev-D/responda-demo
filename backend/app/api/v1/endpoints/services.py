"""RESPONDA Images & Wellness Endpoints.

Implements:
- GET  /api/v1/images/{id}           (authorized image streaming only)
- POST /api/v1/images/{id}/analyse   (quality_status == ACCEPTED check -> 409 otherwise)
- GET  /api/v1/wellness              (private wellness entries)
- GET  /api/v1/wellness/patient/{id} (shared-only wellness entries for assigned clinician)
"""

import os
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlmodel import Session, select
from app.ai.inference import run_xray_inference
from app.api.deps import check_active_consent, get_current_user
from app.core.db import get_session
from app.models.entities import (
    Analysis,
    AnalysisState,
    Case,
    ConsentScope,
    Image,
    QualityStatus,
    User,
    UserRole,
    WellnessEntry,
)
from app.services.audit_service import record_audit_log
from app.services.priority_rules import evaluate_priority

router = APIRouter()


@router.get("/images/{image_id}")
async def get_image_file(
    image_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """
    Authorised image streaming.
    MANDATORY SECURITY REQUIREMENT:
    - Images are NEVER served statically from a public directory.
    - Patient can only access their own case's image.
    - Clinician can ONLY access cases explicitly assigned to them (assigned_clinician_id == current_user.id)
      with active patient consent. Unassigned cases (assigned_clinician_id is None) are denied.
    """
    image = db.get(Image, image_id)
    if not image:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")

    case = db.get(Case, image.case_id)
    if not case or image.case_id != case.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated case not found")

    if current_user.role == UserRole.PATIENT:
        if case.patient_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: you do not own this medical image.",
            )
    elif current_user.role == UserRole.CLINICIAN:
        if case.assigned_clinician_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: case is not assigned to you.",
            )
        if not check_active_consent(case.patient_id, ConsentScope.RESPIRATORY, db):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient has revoked consent for clinical image access.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Role does not have clinical image access.",
        )

    if not os.path.isfile(image.storage_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image file not found on private storage.",
        )

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="IMAGE_ACCESSED",
        resource_type="image",
        resource_id=str(image.id),
        details={"case_id": str(case.id), "role": current_user.role.value},
    )
    db.commit()

    return FileResponse(
        path=image.storage_path,
        media_type=image.file_type,
        headers={"Cache-Control": "private, no-store"},
    )


@router.post("/images/{image_id}/analyse")
async def trigger_analysis(
    image_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """
    Trigger real TorchXRayVision inference on an uploaded image.
    MANDATORY RESPONSIBLE-AI & SECURITY REQUIREMENTS:
    - Patient ownership or explicit clinician assignment verified.
    - Rejected or non-ACCEPTED images NEVER reach inference (returns 409 Conflict).
    - Patient callers NEVER receive model scores in the response.
    """
    image = db.get(Image, image_id)
    if not image:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")

    case = db.get(Case, image.case_id)
    if not case or image.case_id != case.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated case not found")

    if current_user.role == UserRole.PATIENT:
        if case.patient_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: you do not own this image.",
            )
    elif current_user.role == UserRole.CLINICIAN:
        if case.assigned_clinician_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: case is not assigned to you.",
            )
        if not check_active_consent(case.patient_id, ConsentScope.RESPIRATORY, db):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient has revoked consent for clinical analysis.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Role is not permitted to trigger AI analysis.",
        )

    if image.quality_status != QualityStatus.ACCEPTED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Image cannot be analyzed: quality status is '{image.quality_status.value}'. "
                "Only ACCEPTED images that pass technical quality validation may undergo AI analysis."
            ),
        )

    age_group = str(case.symptoms.get("age_group", ""))
    is_pediatric = "18" in age_group and ("under" in age_group.lower() or "<" in age_group)

    result = run_xray_inference(image.storage_path, is_pediatric=is_pediatric)

    analysis = Analysis(
        image_id=image.id,
        model_name=result.model_name,
        model_version=result.model_version,
        preprocessing_version=result.preprocessing_version,
        scores=result.scores,
        analysis_state=result.analysis_state,
    )
    db.add(analysis)

    new_tier, new_reasons = evaluate_priority(
        symptoms=case.symptoms,
        emergency_flags=case.emergency_flags,
        quality_status=image.quality_status,
        analysis_state=result.analysis_state,
    )
    case.priority_tier = new_tier
    case.priority_reasons = new_reasons
    db.add(case)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="AI_ANALYSIS_TRIGGERED",
        resource_type="image",
        resource_id=str(image.id),
        details={
            "case_id": str(case.id),
            "analysis_state": result.analysis_state.value,
            "model_name": result.model_name,
        },
    )
    db.commit()
    db.refresh(analysis)

    if current_user.role == UserRole.PATIENT:
        return {
            "image_id": str(image.id),
            "analysis_state": result.analysis_state.value,
            "status_display": (
                "AI processing completed — results routed to your clinician for review."
                if result.analysis_state == AnalysisState.COMPLETED
                else "Routed for manual clinician review."
            ),
        }

    return {
        "image_id": str(image.id),
        "analysis_id": str(analysis.id),
        "analysis_state": result.analysis_state.value,
        "model_name": result.model_name,
        "model_version": result.model_version,
        "preprocessing_version": result.preprocessing_version,
        "latency_ms": result.latency_ms,
        "model_scores": result.scores,
    }


@router.get("/wellness")
async def list_wellness(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """MindSpace entries for the authenticated patient."""
    statement = (
        select(WellnessEntry)
        .where(WellnessEntry.patient_id == current_user.id)
        .order_by(WellnessEntry.created_at.desc())
    )
    return db.exec(statement).all()


@router.get("/wellness/patient/{patient_id}")
async def get_patient_wellness_for_clinician(
    patient_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    """
    Clinician access to wellness entries:
    - Patient can view their own shared entries.
    - Assigned clinician with active consent can ONLY view entries where shared == True.
    - Unassigned clinicians and other roles are denied (403).
    """
    if current_user.role == UserRole.PATIENT:
        if current_user.id != patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot access another patient's wellness data",
            )
    elif current_user.role == UserRole.CLINICIAN:
        assigned_case = db.exec(
            select(Case)
            .where(Case.patient_id == patient_id)
            .where(Case.assigned_clinician_id == current_user.id)
        ).first()
        if not assigned_case:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access forbidden: you have no assigned case for this patient.",
            )
        if not check_active_consent(patient_id, ConsentScope.RESPIRATORY, db):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Patient has revoked clinical consent.",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Role is not permitted to access patient wellness entries.",
        )

    statement = (
        select(WellnessEntry)
        .where(WellnessEntry.patient_id == patient_id)
        .where(WellnessEntry.shared == True)  # noqa: E712
    )
    return db.exec(statement).all()
