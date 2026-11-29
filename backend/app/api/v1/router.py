"""RESPONDA Backend — API v1 router with all modules."""

from fastapi import APIRouter
from app.api.v1.endpoints import (
    health,
    auth,
    consents,
    cases,
    doctor,
    services,
    referrals,
    wellness,
    community,
    patient_portal,
)

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(consents.router, prefix="/consents", tags=["Consents"])
api_router.include_router(cases.router, prefix="/cases", tags=["Cases"])
api_router.include_router(doctor.router, prefix="/doctor", tags=["Doctor"])
api_router.include_router(referrals.router, tags=["Referrals & Journey"])
api_router.include_router(wellness.router, prefix="/wellness", tags=["MindSpace"])
api_router.include_router(community.router, prefix="/community", tags=["Community Care"])
api_router.include_router(patient_portal.router, prefix="/patient", tags=["Patient Portal"])
api_router.include_router(services.router, tags=["Services"])
