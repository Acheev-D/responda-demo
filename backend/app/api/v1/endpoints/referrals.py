"""RESPONDA Referrals & Health Journey Endpoints (Phase 6).

- POST  /api/v1/cases/{case_id}/referrals  (Clinician creates referral)
- GET   /api/v1/referrals                  (List authorised referrals)
- GET   /api/v1/referrals/{referral_id}    (Get referral detail + events)
- PATCH /api/v1/referrals/{referral_id}    (Clinician updates referral status)
- GET   /api/v1/journey                    (Patient recorded-events timeline, zero AI scores)
"""

from datetime import datetime, timezone
from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select
from app.api.deps import check_active_consent, get_current_user, require_clinician, require_patient
from app.core.db import get_session
from app.models.entities import (
    Analysis,
    AnalysisState,
    AuditLog,
    Case,
    CaseStatus,
    ConsentScope,
    Image,
    Referral,
    ReferralEvent,
    ReferralStatus,
    Review,
    User,
    UserRole,
    WellnessEntry,
)
from app.schemas.referrals import (
    JourneyEventResponse,
    ReferralCreateRequest,
    ReferralEventResponse,
    ReferralResponse,
    ReferralUpdateRequest,
)

router = APIRouter()


def _build_referral_response(ref: Referral, db: Session) -> ReferralResponse:
    ev_stmt = (
        select(ReferralEvent)
        .where(ReferralEvent.referral_id == ref.id)
        .order_by(ReferralEvent.event_time.asc())
    )
    events = db.exec(ev_stmt).all()
    ev_responses: List[ReferralEventResponse] = []
    for ev in events:
        actor = db.get(User, ev.actor_id)
        ev_responses.append(
            ReferralEventResponse(
                id=ev.id,
                referral_id=ev.referral_id,
                status=ev.status,
                actor_id=ev.actor_id,
                actor_name=actor.display_name if actor else "Care Team",
                event_time=ev.event_time,
                note=ev.note,
            )
        )

    return ReferralResponse(
        id=ref.id,
        case_id=ref.case_id,
        created_by=ref.created_by,
        status=ref.status,
        destination=ref.destination,
        appointment_at=ref.appointment_at,
        created_at=ref.created_at,
        updated_at=ref.updated_at,
        events=ev_responses,
    )


@router.post("/cases/{case_id}/referrals", response_model=ReferralResponse, status_code=status.HTTP_201_CREATED)
async def create_referral(
    case_id: UUID,
    payload: ReferralCreateRequest,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ReferralResponse:
    """Clinician creates a referral for an authorised case."""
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
            detail="Patient has revoked consent for clinical actions.",
        )

    if not payload.destination.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Referral destination is required.",
        )

    ref = Referral(
        case_id=case.id,
        created_by=current_user.id,
        status=ReferralStatus.SUBMITTED,
        destination=payload.destination.strip(),
        appointment_at=payload.appointment_at,
    )
    db.add(ref)
    db.flush()

    ev = ReferralEvent(
        referral_id=ref.id,
        status=ReferralStatus.SUBMITTED,
        actor_id=current_user.id,
        note=payload.note.strip() if payload.note else f"Referral created for {ref.destination}",
    )
    db.add(ev)

    if case.assigned_clinician_id is None:
        case.assigned_clinician_id = current_user.id
    case.case_status = CaseStatus.REFERRED
    db.add(case)

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="REFERRAL_CREATED",
            resource_type="referral",
            resource_id=str(ref.id),
            details={"case_id": str(case.id), "destination": ref.destination},
        )
    )

    db.commit()
    db.refresh(ref)
    return _build_referral_response(ref, db)


@router.get("/referrals", response_model=List[ReferralResponse])
async def list_referrals(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> List[ReferralResponse]:
    """List referrals visible to the current patient or clinician."""
    if current_user.role == UserRole.PATIENT:
        case_ids = [
            c.id for c in db.exec(select(Case).where(Case.patient_id == current_user.id)).all()
        ]
        if not case_ids:
            return []
        refs = db.exec(
            select(Referral).where(Referral.case_id.in_(case_ids)).order_by(Referral.created_at.desc())
        ).all()
    elif current_user.role == UserRole.CLINICIAN:
        refs = db.exec(
            select(Referral).where(Referral.created_by == current_user.id).order_by(Referral.created_at.desc())
        ).all()
    else:
        return []

    return [_build_referral_response(r, db) for r in refs]


@router.get("/referrals/{referral_id}", response_model=ReferralResponse)
async def get_referral(
    referral_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> ReferralResponse:
    """Get a single referral and its event history (ownership/assignment enforced)."""
    ref = db.get(Referral, referral_id)
    if not ref:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referral not found")

    case = db.get(Case, ref.case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Associated case not found")

    if current_user.role == UserRole.PATIENT:
        if case.patient_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")
    elif current_user.role == UserRole.CLINICIAN:
        if ref.created_by != current_user.id and case.assigned_clinician_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")
    else:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access forbidden")

    return _build_referral_response(ref, db)


@router.patch("/referrals/{referral_id}", response_model=ReferralResponse)
async def update_referral_status(
    referral_id: UUID,
    payload: ReferralUpdateRequest,
    current_user: User = Depends(require_clinician),
    db: Session = Depends(get_session),
) -> ReferralResponse:
    """Clinician updates referral status and records a ReferralEvent."""
    ref = db.get(Referral, referral_id)
    if not ref:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referral not found")

    if ref.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the creating clinician may update this referral.",
        )

    ref.status = payload.status
    ref.updated_at = datetime.now(timezone.utc)
    if payload.appointment_at is not None:
        ref.appointment_at = payload.appointment_at
    db.add(ref)

    ev = ReferralEvent(
        referral_id=ref.id,
        status=payload.status,
        actor_id=current_user.id,
        note=payload.note.strip() if payload.note else f"Status updated to {payload.status.value}",
    )
    db.add(ev)

    db.add(
        AuditLog(
            actor_id=current_user.id,
            action="REFERRAL_STATUS_UPDATED",
            resource_type="referral",
            resource_id=str(ref.id),
            details={"new_status": payload.status.value},
        )
    )

    db.commit()
    db.refresh(ref)
    return _build_referral_response(ref, db)


@router.get("/journey", response_model=List[JourneyEventResponse])
async def get_health_journey(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[JourneyEventResponse]:
    """
    Patient Health Journey timeline of RECORDED EVENTS ONLY (PROJECT.md §11).
    Contains ZERO AI model scores and NO inferred diagnoses.
    """
    events: List[JourneyEventResponse] = []

    cases = db.exec(select(Case).where(Case.patient_id == current_user.id)).all()
    for c in cases:
        events.append(
            JourneyEventResponse(
                id=f"case-{c.id}",
                event_type="symptom_checkin",
                title="Respiratory Symptom Check-in",
                description=f"Submitted symptoms (Priority tier: {c.priority_tier.value.replace('_', ' ')}).",
                timestamp=c.created_at,
                case_id=str(c.id),
                status_badge=c.priority_tier.value,
            )
        )

        images = db.exec(select(Image).where(Image.case_id == c.id)).all()
        for img in images:
            events.append(
                JourneyEventResponse(
                    id=f"img-{img.id}",
                    event_type="quality_result",
                    title="Chest Image Upload & Technical Quality Check",
                    description=f"Image uploaded ({img.file_type}) — technical status: {img.quality_status.value.replace('_', ' ')}.",
                    timestamp=img.uploaded_at,
                    case_id=str(c.id),
                    status_badge=img.quality_status.value,
                )
            )

            analyses = db.exec(select(Analysis).where(Analysis.image_id == img.id)).all()
            for ana in analyses:
                safe_msg = (
                    "Automated chest image processing completed and routed to your clinician."
                    if ana.analysis_state == AnalysisState.COMPLETED
                    else "Case routed for manual clinician review."
                )
                events.append(
                    JourneyEventResponse(
                        id=f"ana-{ana.id}",
                        event_type="analysis_status",
                        title="AI Processing Status",
                        description=safe_msg,
                        timestamp=ana.created_at,
                        case_id=str(c.id),
                        status_badge=ana.analysis_state.value,
                    )
                )

        reviews = db.exec(select(Review).where(Review.case_id == c.id)).all()
        for rev in reviews:
            doc = db.get(User, rev.clinician_id)
            doc_name = doc.display_name if doc else "Clinician"
            events.append(
                JourneyEventResponse(
                    id=f"rev-{rev.id}",
                    event_type="clinician_review",
                    title=f"Clinician Review by {doc_name}",
                    description=rev.review_notes or "Clinician completed case review.",
                    timestamp=rev.reviewed_at,
                    case_id=str(c.id),
                    status_badge="REVIEWED",
                )
            )

        referrals = db.exec(select(Referral).where(Referral.case_id == c.id)).all()
        for ref in referrals:
            ref_events = db.exec(
                select(ReferralEvent).where(ReferralEvent.referral_id == ref.id)
            ).all()
            for rev_ev in ref_events:
                events.append(
                    JourneyEventResponse(
                        id=f"refev-{rev_ev.id}",
                        event_type="referral_update",
                        title=f"Referral ({ref.destination}) — {rev_ev.status.value.replace('_', ' ')}",
                        description=rev_ev.note or f"Referral status updated to {rev_ev.status.value}.",
                        timestamp=rev_ev.event_time,
                        case_id=str(c.id),
                        referral_id=str(ref.id),
                        status_badge=rev_ev.status.value,
                    )
                )

    # Include patient's own MindSpace mood check-ins (only in patient's own view)
    wellness = db.exec(select(WellnessEntry).where(WellnessEntry.patient_id == current_user.id)).all()
    for w in wellness:
        mood_val = w.answers.get("mood_score", "")
        events.append(
            JourneyEventResponse(
                id=f"well-{w.id}",
                event_type="mood_checkin",
                title="MindSpace Mood Check-in (Private)",
                description=f"Recorded wellbeing check-in (Mood: {mood_val}/5).",
                timestamp=w.created_at,
                status_badge="PRIVATE",
            )
        )

    events.sort(key=lambda e: e.timestamp, reverse=True)
    return events
