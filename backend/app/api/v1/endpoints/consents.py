"""RESPONDA Consents Endpoints.

POST  /api/v1/consents
GET   /api/v1/consents
PATCH /api/v1/consents/{id}
"""

from datetime import datetime, timezone
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from app.api.deps import get_current_user, require_patient
from app.core.db import get_session
from app.models.entities import Consent, ConsentStatus, User
from app.schemas.consent import ConsentCreate, ConsentResponse, ConsentUpdate
from app.services.audit_service import record_audit_log

router = APIRouter()


@router.post("", response_model=ConsentResponse, status_code=status.HTTP_201_CREATED)
async def create_consent(
    payload: ConsentCreate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> ConsentResponse:
    """Patient grants consent for a given scope."""
    # Check if consent for this scope already exists
    statement = (
        select(Consent)
        .where(Consent.patient_id == current_user.id)
        .where(Consent.scope == payload.scope)
    )
    existing = db.exec(statement).first()

    now = datetime.now(timezone.utc)
    if existing:
        existing.consent_status = ConsentStatus.GRANTED
        existing.granted_at = now
        existing.revoked_at = None
        db.add(existing)
        db.commit()
        db.refresh(existing)
        return ConsentResponse.model_validate(existing)

    consent = Consent(
        patient_id=current_user.id,
        scope=payload.scope,
        consent_status=ConsentStatus.GRANTED,
    )
    db.add(consent)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="CONSENT_UPDATED",
        resource_type="consent",
        resource_id=str(consent.id),
        details={"scope": consent.scope.value, "status": consent.consent_status.value},
    )
    db.commit()
    db.refresh(consent)
    return ConsentResponse.model_validate(consent)


@router.get("", response_model=List[ConsentResponse])
async def list_consents(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[ConsentResponse]:
    """List all consents for the current patient."""
    statement = select(Consent).where(Consent.patient_id == current_user.id)
    consents = db.exec(statement).all()
    return [ConsentResponse.model_validate(c) for c in consents]


@router.patch("/{consent_id}", response_model=ConsentResponse)
async def update_consent(
    consent_id: UUID,
    payload: ConsentUpdate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> ConsentResponse:
    """Update or revoke consent (patient's own consent only)."""
    consent = db.get(Consent, consent_id)
    if not consent or consent.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consent record not found",
        )

    now = datetime.now(timezone.utc)
    consent.consent_status = payload.consent_status
    if payload.consent_status == ConsentStatus.REVOKED:
        consent.revoked_at = now
    else:
        consent.granted_at = now
        consent.revoked_at = None

    db.add(consent)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="CONSENT_UPDATED",
        resource_type="consent",
        resource_id=str(consent.id),
        details={"scope": consent.scope.value, "status": consent.consent_status.value},
    )
    db.commit()
    db.refresh(consent)
    return ConsentResponse.model_validate(consent)
