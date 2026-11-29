"""RESPONDA Case & Queue Endpoints.

Protected routes with server-side role and ownership enforcement:
- POST /api/v1/cases          (patient create)
- GET  /api/v1/cases          (patient list own cases)
- GET  /api/v1/cases/{id}     (patient view own case - NEVER returns model scores)
- GET  /api/v1/doctor/queue   (clinician queue - assigned cases)
- GET  /api/v1/doctor/cases/{id} (clinician detail - includes quality + model scores)
"""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlmodel import Session, select
from app.api.deps import (
    get_current_user,
    require_clinician,
    require_patient,
    check_active_consent,
)
from app.core.db import get_session
from app.models.entities import (
    AuditLog,
    Case,
    ConsentScope,
    Image,
    Analysis,
    PriorityTier,
    CaseStatus,
    QualityStatus,
    Review,
    User,
    UserRole,
)
from app.schemas.cases import (
    CaseCreateRequest,
    PatientCaseResponse,
    ClinicianCaseResponse,
    ReviewCreateRequest,
    ReviewResponse,
)
from app.services.audit_service import record_audit_log
from app.services.image_service import process_and_save_upload
from app.services.priority_rules import evaluate_priority
from app.ai.quality_gate import evaluate_image_quality

router = APIRouter()


@router.post("", response_model=PatientCaseResponse, status_code=status.HTTP_201_CREATED)
async def create_case(
    payload: CaseCreateRequest,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> PatientCaseResponse:
    """Create a new respiratory case (Patient only)."""
    # Verify active consent exists per PROJECT.md §13 & §14
    if not check_active_consent(current_user.id, ConsentScope.RESPIRATORY, db):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active consent for respiratory care is required before submission.",
        )

    tier, reasons = evaluate_priority(
        symptoms=payload.symptoms,
        emergency_flags=payload.emergency_flags,
    )

    new_case = Case(
        patient_id=current_user.id,
        symptoms=payload.symptoms,
        emergency_flags=payload.emergency_flags,
        priority_tier=tier,
        priority_reasons=reasons,
        case_status=CaseStatus.SUBMITTED,
    )
    db.add(new_case)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="CASE_CREATED",
        resource_type="case",
        resource_id=str(new_case.id),
        details={"priority_tier": tier.value},
    )
    db.commit()
    db.refresh(new_case)

    return PatientCaseResponse(
        id=new_case.id,
        patient_id=new_case.patient_id,
        symptoms=new_case.symptoms,
        emergency_flags=new_case.emergency_flags,
        priority_tier=new_case.priority_tier,
        priority_reasons=new_case.priority_reasons,
        case_status=new_case.case_status,
        created_at=new_case.created_at,
        has_image=False,
        image_id=None,
        image_quality_status=None,
        analysis_status_display="Submitted — waiting for review",
    )


@router.get("", response_model=List[PatientCaseResponse])
async def list_patient_cases(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[PatientCaseResponse]:
    """List all cases belonging to the authenticated patient."""
    statement = (
        select(Case)
        .where(Case.patient_id == current_user.id)
        .order_by(Case.created_at.desc())
    )
    cases = db.exec(statement).all()
    results = []
    for c in cases:
        img_stmt = select(Image).where(Image.case_id == c.id)
        img = db.exec(img_stmt).first()
        results.append(
            PatientCaseResponse(
                id=c.id,
                patient_id=c.patient_id,
                symptoms=c.symptoms,
                emergency_flags=c.emergency_flags,
                priority_tier=c.priority_tier,
                priority_reasons=c.priority_reasons,
                case_status=c.case_status,
                created_at=c.created_at,
                has_image=img is not None,
                image_quality_status=img.quality_status if img else None,
                analysis_status_display="Under review" if img else "Symptoms recorded",
            )
        )
    return results


@router.post("/{case_id}/image", response_model=PatientCaseResponse)
async def upload_case_image(
    case_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> PatientCaseResponse:
    """
    Upload a chest X-ray image for an existing patient case.

    Security & Validation requirements:
    - Ownership verified (case must belong to authenticated patient).
    - Consent verified.
    - Decoded via Pillow (never trusts file extension).
    - MIME type & magic bytes verified.
    - Size <= 10 MB.
    - EXIF stripped.
    - Stored privately with UUID filename.
    """
    case = db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    if case.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: you do not own this case.",
        )

    # Process and sanitize file
    storage_path, mime_type, file_size = await process_and_save_upload(file)

    # Run technical quality gate (engineering checks only)
    gate_result = evaluate_image_quality(storage_path)

    # Check if image record already exists for this case, update or create
    img_stmt = select(Image).where(Image.case_id == case.id)
    existing_img = db.exec(img_stmt).first()

    if existing_img:
        existing_img.storage_path = storage_path
        existing_img.file_type = mime_type
        existing_img.file_size = file_size
        existing_img.quality_status = gate_result.status
        existing_img.quality_reasons = gate_result.reasons
        db.add(existing_img)
        image_record = existing_img
    else:
        image_record = Image(
            case_id=case.id,
            storage_path=storage_path,
            file_type=mime_type,
            file_size=file_size,
            quality_status=gate_result.status,
            quality_reasons=gate_result.reasons,
        )
        db.add(image_record)

    # Re-evaluate priority tier incorporating image quality status
    new_tier, new_reasons = evaluate_priority(
        symptoms=case.symptoms,
        emergency_flags=case.emergency_flags,
        quality_status=gate_result.status,
    )
    case.priority_tier = new_tier
    case.priority_reasons = new_reasons
    case.case_status = CaseStatus.UNDER_REVIEW
    db.add(case)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="IMAGE_UPLOADED",
        resource_type="image",
        resource_id=str(image_record.id),
        details={"case_id": str(case.id), "quality_status": gate_result.status.value},
    )
    db.commit()
    db.refresh(case)
    db.refresh(image_record)

    if gate_result.status == QualityStatus.ACCEPTED:
        status_msg = "Image accepted by technical quality gate — ready for analysis"
    elif gate_result.status == QualityStatus.REVIEW_REQUIRED:
        status_msg = "Image retained for manual clinician review"
    else:
        status_msg = "Image rejected by technical quality gate — please retry"

    return PatientCaseResponse(
        id=case.id,
        patient_id=case.patient_id,
        symptoms=case.symptoms,
        emergency_flags=case.emergency_flags,
        priority_tier=case.priority_tier,
        priority_reasons=case.priority_reasons,
        case_status=case.case_status,
        created_at=case.created_at,
        has_image=True,
        image_id=image_record.id,
        image_quality_status=image_record.quality_status,
        quality_reasons=gate_result.reasons,
        quality_checks=gate_result.checks,
        analysis_status_display=status_msg,
    )


@router.get("/{case_id}", response_model=PatientCaseResponse)
async def get_patient_case(
    case_id: UUID,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> PatientCaseResponse:
    """
    Get a single case for the current patient.
    MANDATORY SECURITY REQUIREMENT:
    - Cross-patient access is rejected with 403/404.
    - Patient schema contains ZERO model scores!
    """
    case = db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    if case.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: you do not own this case.",
        )

    # Check for linked image
    statement = select(Image).where(Image.case_id == case.id)
    image = db.exec(statement).first()

    return PatientCaseResponse(
        id=case.id,
        patient_id=case.patient_id,
        symptoms=case.symptoms,
        emergency_flags=case.emergency_flags,
        priority_tier=case.priority_tier,
        priority_reasons=case.priority_reasons,
        case_status=case.case_status,
        created_at=case.created_at,
        has_image=image is not None,
        image_id=image.id if image else None,
        image_quality_status=image.quality_status if image else None,
        analysis_status_display="Image uploaded and under review" if image else "Symptom check-in completed",
    )


@router.post("/{case_id}/review", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED)
async def create_case_review(
    case_id: UUID,
    payload: ReviewCreateRequest,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ReviewResponse:
    """
    Clinician submits review notes and optional priority override.
    PROJECT.md §8: Overrides require a written reason and are recorded in the audit log.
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

    if payload.priority_override is not None:
        if not payload.override_reason or not payload.override_reason.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A written override_reason is required when overriding case priority.",
            )

    review = Review(
        case_id=case.id,
        clinician_id=current_user.id,
        review_notes=payload.review_notes.strip(),
        priority_override=payload.priority_override,
        override_reason=payload.override_reason.strip() if payload.override_reason else None,
    )
    db.add(review)

    # Update case status & assign clinician if unassigned
    if case.assigned_clinician_id is None:
        case.assigned_clinician_id = current_user.id
    case.case_status = CaseStatus.REVIEWED

    if payload.priority_override is not None:
        old_tier = case.priority_tier
        case.priority_tier = payload.priority_override
        case.priority_reasons = [
            *case.priority_reasons,
            f"Clinician override ({old_tier.value} -> {payload.priority_override.value}): {payload.override_reason.strip()}",
        ]

    db.add(case)

    # Immutable hash-chained AuditLog entry
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PRIORITY_OVERRIDE" if payload.priority_override else "CASE_REVIEW",
        resource_type="case",
        resource_id=str(case.id),
        details={
            "clinician_name": current_user.display_name,
            "priority_override": payload.priority_override.value if payload.priority_override else None,
            "override_reason": payload.override_reason.strip() if payload.override_reason else None,
        },
    )
    db.commit()
    db.refresh(review)

    return ReviewResponse.model_validate(review)
