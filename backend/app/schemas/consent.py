"""RESPONDA Pydantic Schemas for Consents."""

from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict
from app.models.entities import ConsentScope, ConsentStatus


class ConsentCreate(BaseModel):
    scope: ConsentScope = ConsentScope.RESPIRATORY


class ConsentUpdate(BaseModel):
    consent_status: ConsentStatus


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    scope: ConsentScope
    consent_status: ConsentStatus
    granted_at: datetime
    revoked_at: Optional[datetime] = None
