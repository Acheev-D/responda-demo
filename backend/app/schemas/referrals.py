"""RESPONDA Referrals & Health Journey Schemas."""

from datetime import datetime
from typing import List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict
from app.models.entities import ReferralStatus


class ReferralCreateRequest(BaseModel):
    destination: str
    appointment_at: Optional[datetime] = None
    note: Optional[str] = None


class ReferralUpdateRequest(BaseModel):
    status: ReferralStatus
    appointment_at: Optional[datetime] = None
    note: Optional[str] = None


class ReferralEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    referral_id: UUID
    status: ReferralStatus
    actor_id: UUID
    actor_name: Optional[str] = None
    event_time: datetime
    note: Optional[str] = None


class ReferralResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    case_id: UUID
    created_by: UUID
    status: ReferralStatus
    destination: str
    appointment_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    events: List[ReferralEventResponse] = []


class JourneyEventResponse(BaseModel):
    """
    Patient-visible Health Journey timeline event.
    Recorded events only — NEVER includes model scores or inferred diagnoses.
    """
    id: str
    event_type: str  # symptom_checkin | xray_upload | quality_result | analysis_status | clinician_review | referral_update | mood_checkin
    title: str
    description: str
    timestamp: datetime
    case_id: Optional[str] = None
    referral_id: Optional[str] = None
    status_badge: Optional[str] = None
