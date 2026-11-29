"""RESPONDA MindSpace Wellness Endpoints (Phase 7).

- POST  /api/v1/wellness          (Create mood check-in, private by default)
- GET   /api/v1/wellness          (List own wellness entries)
- GET   /api/v1/wellness/history  (Mood history & trend series)
- PATCH /api/v1/wellness/{id}/share (Explicitly toggle sharing)

Privacy rules (PROJECT.md §0, §10):
- shared=False by default.
- Never affects respiratory priority.
- Wording is strictly non-diagnostic; no real-time monitoring implied.
"""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import Session, select
from app.api.deps import require_patient
from app.core.db import get_session
from app.models.entities import User, WellnessEntry

router = APIRouter()


class MoodCheckInRequest(BaseModel):
    mood_score: int = Field(ge=1, le=5)
    emotions: List[str] = []
    note: Optional[str] = None
    shared: bool = False  # Private by default


class WellnessShareRequest(BaseModel):
    shared: bool


class WellnessEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    entry_type: str
    answers: dict
    score: Optional[int] = None
    shared: bool
    created_at: datetime


@router.post("", response_model=WellnessEntryResponse, status_code=status.HTTP_201_CREATED)
async def create_mood_checkin(
    payload: MoodCheckInRequest,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> WellnessEntryResponse:
    """Record a private MindSpace mood check-in."""
    entry = WellnessEntry(
        patient_id=current_user.id,
        entry_type="mood",
        answers={
            "mood_score": payload.mood_score,
            "emotions": payload.emotions,
            "note": payload.note.strip() if payload.note else "",
        },
        score=payload.mood_score,
        shared=payload.shared,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return WellnessEntryResponse.model_validate(entry)


@router.get("/history", response_model=List[WellnessEntryResponse])
async def get_wellness_history(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[WellnessEntryResponse]:
    """Retrieve patient's own mood check-in history (oldest to newest for trend charting)."""
    statement = (
        select(WellnessEntry)
        .where(WellnessEntry.patient_id == current_user.id)
        .order_by(WellnessEntry.created_at.asc())
    )
    entries = db.exec(statement).all()
    return [WellnessEntryResponse.model_validate(e) for e in entries]


@router.patch("/{entry_id}/share", response_model=WellnessEntryResponse)
async def toggle_wellness_sharing(
    entry_id: UUID,
    payload: WellnessShareRequest,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> WellnessEntryResponse:
    """Explicitly opt-in or opt-out of sharing a specific MindSpace entry."""
    entry = db.get(WellnessEntry, entry_id)
    if not entry or entry.patient_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Wellness entry not found",
        )
    entry.shared = payload.shared
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return WellnessEntryResponse.model_validate(entry)
