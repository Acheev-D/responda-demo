"""RESPONDA Backend — Patient Portal APIs:
- Patient Overview aggregation
- Patient Profile (GET / PUT)
- Smart AI Symptom Assistant (5 categories, EN/HI, Risk Levels, Photo upload/stream)
- Personal Health Records (unified searchable medical history)
- Appointment Management (request, list, reschedule, cancel)
- Emergency Contact Management (CRUD)
"""

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import Session, select

from app.api.deps import get_current_user, require_patient
from app.core.db import get_session
from app.models.entities import (
    Appointment,
    AppointmentStatus,
    AssessmentCategory,
    Case,
    EmergencyContact,
    PatientProfile,
    PatientRiskLevel,
    Referral,
    SymptomAssessment,
    User,
    UserRole,
)
from app.services.audit_service import record_audit_log
from app.services.image_service import process_and_save_upload

router = APIRouter()


class PatientProfileUpdate(BaseModel):
    age: Optional[int] = Field(default=None, ge=0, le=120)
    sex: Optional[str] = Field(default=None, max_length=20)
    blood_group: Optional[str] = Field(default=None, max_length=10)
    allergies: str = Field(default="", max_length=300)
    chronic_conditions: str = Field(default="", max_length=300)
    city_or_village: str = Field(default="", max_length=120)
    preferred_language: str = Field(default="en", max_length=10)


class SymptomAssessmentCreate(BaseModel):
    category: AssessmentCategory
    language: str = Field(default="en", max_length=10)
    symptoms: List[str] = Field(default_factory=list)
    duration: str = Field(default="1-2 days", max_length=60)
    severity: str = Field(default="mild", max_length=30)
    medical_history: str = Field(default="", max_length=400)
    warning_signs: List[str] = Field(default_factory=list)


class SymptomAssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    patient_id: UUID
    category: AssessmentCategory
    language: str
    symptoms: List[str]
    duration: str
    severity: str
    medical_history: str
    warning_signs: List[str]
    risk_level: PatientRiskLevel
    clinician_review_required: bool
    emergency_override: bool
    explanation: str
    recommended_next_step: str
    has_photo: bool = False
    clinician_notes: Optional[str] = None
    created_at: datetime


class AppointmentCreate(BaseModel):
    clinician_id: UUID
    appointment_date: str = Field(min_length=4, max_length=30)
    time_slot: str = Field(min_length=2, max_length=40)
    reason: str = Field(min_length=3, max_length=300)


class AppointmentUpdate(BaseModel):
    appointment_date: Optional[str] = Field(default=None, max_length=30)
    time_slot: Optional[str] = Field(default=None, max_length=40)
    status: Optional[AppointmentStatus] = None
    notes: Optional[str] = Field(default=None, max_length=300)


class EmergencyContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    relationship: str = Field(default="Family", max_length=50)
    phone: str = Field(min_length=5, max_length=25)
    is_primary: bool = False


def _evaluate_smart_assistant(payload: SymptomAssessmentCreate) -> Dict[str, Any]:
    """Deterministic, safety-first preliminary risk evaluation.
    Never diagnoses and never prescribes medications.
    """
    is_hi = payload.language == "hi"
    has_warning = len([w for w in payload.warning_signs if w.strip()]) > 0
    sev = payload.severity.lower().strip()

    if has_warning or sev == "severe":
        risk = PatientRiskLevel.HIGH_RISK
        emergency_override = has_warning
        clinician_required = True
        if has_warning:
            explanation = (
                "आपातकालीन चेतावनी लक्षण चुने गए हैं, इसलिए यह जांच उच्च जोखिम (High Risk) में रखी गई है।"
                if is_hi
                else "Emergency warning signs were reported, so routine guidance is overridden to High Risk."
            )
            next_step = (
                "यदि लक्षण गंभीर या अचानक हैं तो तुरंत 112 पर कॉल करें या निकटतम आपातकालीन अस्पताल जाएं। यह AI निदान नहीं है।"
                if is_hi
                else "Call 112 immediately or visit the nearest hospital emergency unit if symptoms are acute. Preliminary guidance only — not a medical diagnosis."
            )
        else:
            explanation = (
                "लक्षणों की गंभीरता अधिक होने के कारण डॉक्टर द्वारा समीक्षा आवश्यक है।"
                if is_hi
                else "Severe symptoms reported. Prompt healthcare professional evaluation is recommended."
            )
            next_step = (
                "आज ही चिकित्सक से अपॉइंटमेंट लें या नजदीकी स्वास्थ्य केंद्र जाएं।"
                if is_hi
                else "Request a same-day clinician review or visit your nearest Primary/Community Health Centre."
            )
    elif sev == "moderate" or len(payload.symptoms) >= 3 or "week" in payload.duration.lower():
        risk = PatientRiskLevel.MODERATE_RISK
        emergency_override = False
        clinician_required = True
        explanation = (
            "मध्यम स्तर के लक्षण या लंबी अवधि के कारण चिकित्सक से परामर्श उचित है।"
            if is_hi
            else "Moderate or persistent symptoms benefit from clinician review and structured follow-up."
        )
        next_step = (
            "नजदीकी डॉक्टर या अपॉइंटमेंट सेक्शन के माध्यम से परामर्श बुक करें। यदि चेतावनी लक्षण दिखें तो तुरंत आपातकालीन सहायता लें।"
            if is_hi
            else "Schedule an appointment with a RESPONDA clinician. Seek urgent care if any warning signs develop."
        )
    else:
        risk = PatientRiskLevel.LOW_RISK
        emergency_override = False
        clinician_required = False
        explanation = (
            "अभी कोई गंभीर चेतावनी संकेत नहीं मिला है। लक्षणों पर निगरानी रखें।"
            if is_hi
            else "No immediate warning signs reported. Continue monitoring symptoms closely."
        )
        next_step = (
            "आराम करें, पर्याप्त पानी पिएं और यदि लक्षण 2-3 दिनों में न सुधरें तो डॉक्टर से मिलें।"
            if is_hi
            else "Monitor your symptoms over the next 48 hours and book a routine consultation if they persist or worsen."
        )

    return {
        "risk_level": risk,
        "emergency_override": emergency_override,
        "clinician_review_required": clinician_required,
        "explanation": explanation,
        "recommended_next_step": next_step,
    }


@router.get("/overview")
async def get_patient_overview(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Aggregated summary for PatientDashboard."""
    profile = db.exec(select(PatientProfile).where(PatientProfile.user_id == current_user.id)).first()
    cases = db.exec(
        select(Case).where(Case.patient_id == current_user.id).order_by(Case.created_at.desc())
    ).all()
    assessments = db.exec(
        select(SymptomAssessment)
        .where(SymptomAssessment.patient_id == current_user.id)
        .order_by(SymptomAssessment.created_at.desc())
    ).all()
    appointments = db.exec(
        select(Appointment)
        .where(Appointment.patient_id == current_user.id)
        .order_by(Appointment.created_at.desc())
    ).all()
    case_ids = [c.id for c in cases]
    referrals = (
        db.exec(select(Referral).where(Referral.case_id.in_(case_ids)).order_by(Referral.created_at.desc())).all()
        if case_ids
        else []
    )
    contacts = db.exec(
        select(EmergencyContact).where(EmergencyContact.patient_id == current_user.id)
    ).all()

    pending_reports = sum(1 for c in cases if c.case_status.value in ("SUBMITTED", "UNDER_REVIEW"))
    upcoming_appts = [
        a for a in appointments if a.status in (AppointmentStatus.REQUESTED, AppointmentStatus.CONFIRMED, AppointmentStatus.RESCHEDULED)
    ]

    return {
        "profile": profile,
        "counts": {
            "total_cases": len(cases),
            "symptom_assessments": len(assessments),
            "pending_reports": pending_reports,
            "upcoming_appointments": len(upcoming_appts),
            "active_referrals": len(referrals),
            "emergency_contacts": len(contacts),
        },
        "recent_assessments": [
            {
                "id": str(a.id),
                "category": a.category,
                "risk_level": a.risk_level,
                "duration": a.duration,
                "created_at": a.created_at.isoformat(),
            }
            for a in assessments[:3]
        ],
        "upcoming_appointments": upcoming_appts[:3],
    }


@router.get("/profile")
async def get_patient_profile(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Dict[str, Any]:
    profile = db.exec(select(PatientProfile).where(PatientProfile.user_id == current_user.id)).first()
    if not profile:
        profile = PatientProfile(user_id=current_user.id)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return {
        "user": {
            "id": str(current_user.id),
            "email": current_user.email,
            "display_name": current_user.display_name,
        },
        "profile": profile,
    }


@router.put("/profile")
async def update_patient_profile(
    payload: PatientProfileUpdate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> PatientProfile:
    profile = db.exec(select(PatientProfile).where(PatientProfile.user_id == current_user.id)).first()
    if not profile:
        profile = PatientProfile(user_id=current_user.id)
        db.add(profile)

    profile.age = payload.age
    profile.sex = payload.sex
    profile.blood_group = payload.blood_group
    profile.allergies = payload.allergies
    profile.chronic_conditions = payload.chronic_conditions
    profile.city_or_village = payload.city_or_village
    profile.preferred_language = payload.preferred_language
    profile.updated_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PATIENT_PROFILE_UPDATED",
        resource_type="patient_profile",
        resource_id=str(current_user.id),
    )
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/assessments", response_model=List[SymptomAssessmentResponse])
async def list_patient_assessments(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[SymptomAssessmentResponse]:
    rows = db.exec(
        select(SymptomAssessment)
        .where(SymptomAssessment.patient_id == current_user.id)
        .order_by(SymptomAssessment.created_at.desc())
    ).all()
    return [
        SymptomAssessmentResponse(
            id=r.id,
            patient_id=r.patient_id,
            category=r.category,
            language=r.language,
            symptoms=r.symptoms,
            duration=r.duration,
            severity=r.severity,
            medical_history=r.medical_history,
            warning_signs=r.warning_signs,
            risk_level=r.risk_level,
            clinician_review_required=r.clinician_review_required,
            emergency_override=r.emergency_override,
            explanation=r.explanation,
            recommended_next_step=r.recommended_next_step,
            has_photo=bool(r.photo_path),
            clinician_notes=r.clinician_notes,
            created_at=r.created_at,
        )
        for r in rows
    ]


@router.post("/assessments", response_model=SymptomAssessmentResponse, status_code=status.HTTP_201_CREATED)
async def create_patient_assessment(
    payload: SymptomAssessmentCreate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> SymptomAssessmentResponse:
    outcome = _evaluate_smart_assistant(payload)
    item = SymptomAssessment(
        patient_id=current_user.id,
        category=payload.category,
        language=payload.language,
        symptoms=payload.symptoms,
        duration=payload.duration,
        severity=payload.severity,
        medical_history=payload.medical_history,
        warning_signs=payload.warning_signs,
        risk_level=outcome["risk_level"],
        clinician_review_required=outcome["clinician_review_required"],
        emergency_override=outcome["emergency_override"],
        explanation=outcome["explanation"],
        recommended_next_step=outcome["recommended_next_step"],
    )
    db.add(item)
    db.flush()

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="SMART_SYMPTOM_ASSESSMENT_CREATED",
        resource_type="symptom_assessment",
        resource_id=str(item.id),
        details={"category": payload.category.value, "risk_level": outcome["risk_level"].value},
    )
    db.commit()
    db.refresh(item)
    return SymptomAssessmentResponse(
        id=item.id,
        patient_id=item.patient_id,
        category=item.category,
        language=item.language,
        symptoms=item.symptoms,
        duration=item.duration,
        severity=item.severity,
        medical_history=item.medical_history,
        warning_signs=item.warning_signs,
        risk_level=item.risk_level,
        clinician_review_required=item.clinician_review_required,
        emergency_override=item.emergency_override,
        explanation=item.explanation,
        recommended_next_step=item.recommended_next_step,
        has_photo=False,
        clinician_notes=item.clinician_notes,
        created_at=item.created_at,
    )


@router.post("/assessments/{assessment_id}/photo")
async def upload_assessment_photo(
    assessment_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Dict[str, Any]:
    item = db.get(SymptomAssessment, assessment_id)
    if not item:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if item.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access forbidden")

    storage_path, mime_type, file_size = await process_and_save_upload(file)
    item.photo_path = storage_path
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PATIENT_ASSESSMENT_PHOTO_UPLOADED",
        resource_type="symptom_assessment",
        resource_id=str(item.id),
        details={"mime_type": mime_type, "size_bytes": file_size},
    )
    db.commit()
    return {
        "assessment_id": str(item.id),
        "has_photo": True,
        "note": "Stored securely for clinician review. Chest X-ray AI is not applied to skin, eye, or wound photographs.",
    }


@router.get("/assessments/{assessment_id}/photo")
async def stream_assessment_photo(
    assessment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
):
    item = db.get(SymptomAssessment, assessment_id)
    if not item or not item.photo_path:
        raise HTTPException(status_code=404, detail="Photo not found")
    if item.patient_id != current_user.id and current_user.role != UserRole.CLINICIAN:
        raise HTTPException(status_code=403, detail="Access forbidden")
    path = Path(item.photo_path)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Photo file missing")
    return FileResponse(path)


@router.get("/records")
async def get_personal_health_records(
    q: Optional[str] = None,
    record_type: Optional[str] = None,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Dict[str, Any]:
    """Chronological Personal Health Records combining X-ray cases, symptom assessments, and referrals."""
    cases = db.exec(select(Case).where(Case.patient_id == current_user.id)).all()
    case_ids = [c.id for c in cases]
    assessments = db.exec(select(SymptomAssessment).where(SymptomAssessment.patient_id == current_user.id)).all()
    referrals = db.exec(select(Referral).where(Referral.case_id.in_(case_ids))).all() if case_ids else []
    profile = db.exec(select(PatientProfile).where(PatientProfile.user_id == current_user.id)).first()

    records: List[Dict[str, Any]] = []

    for c in cases:
        records.append(
            {
                "id": str(c.id),
                "type": "xray_case",
                "title": f"Respiratory & Chest X-ray Case #{str(c.id)[:8].upper()}",
                "status": c.case_status.value,
                "risk_or_priority": c.priority_tier.value,
                "summary": f"Analysis: {c.analysis_state.value.replace('_', ' ')}" if getattr(c, "analysis_state", None) else "Submitted for clinician review",
                "clinician_notes": getattr(c, "clinician_notes", None),
                "has_image": bool(getattr(c, "image_path", None) or getattr(c, "xray_image_path", None)),
                "created_at": c.created_at.isoformat(),
            }
        )

    for a in assessments:
        records.append(
            {
                "id": str(a.id),
                "type": "symptom_assessment",
                "title": f"{a.category.value.title()} Symptom Assessment",
                "status": "REVIEW_REQUIRED" if a.clinician_review_required else "SELF_MONITORING",
                "risk_or_priority": a.risk_level.value,
                "summary": f"{', '.join(a.symptoms) or 'Structured check'} ({a.duration}) — {a.recommended_next_step}",
                "clinician_notes": a.clinician_notes,
                "has_image": bool(a.photo_path),
                "created_at": a.created_at.isoformat(),
            }
        )

    for r in referrals:
        fac = getattr(r, "facility_name", None) or getattr(r, "recommended_facility", None) or getattr(r, "destination_facility", "Healthcare Facility")
        notes = getattr(r, "notes", None) or getattr(r, "reason", None)
        records.append(
            {
                "id": str(r.id),
                "type": "referral",
                "title": f"Referral to {fac}",
                "status": r.status.value,
                "risk_or_priority": "REFERRAL",
                "summary": notes or "Care coordination referral",
                "clinician_notes": notes,
                "has_image": False,
                "created_at": r.created_at.isoformat(),
            }
        )

    if record_type and record_type != "all":
        records = [rec for rec in records if rec["type"] == record_type]
    if q and q.strip():
        needle = q.strip().lower()
        records = [
            rec
            for rec in records
            if needle in rec["title"].lower()
            or needle in rec["summary"].lower()
            or (rec["clinician_notes"] and needle in rec["clinician_notes"].lower())
        ]

    records.sort(key=lambda r: r["created_at"], reverse=True)
    return {
        "profile": profile,
        "records": records,
    }


@router.get("/clinicians")
async def list_available_clinicians(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> List[Dict[str, str]]:
    clinicians = db.exec(select(User).where(User.role == UserRole.CLINICIAN, User.is_active == True)).all()  # noqa: E712
    return [{"id": str(c.id), "display_name": c.display_name, "email": c.email} for c in clinicians]


@router.get("/appointments")
async def list_appointments(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> List[Appointment]:
    if current_user.role == UserRole.PATIENT:
        return db.exec(
            select(Appointment)
            .where(Appointment.patient_id == current_user.id)
            .order_by(Appointment.created_at.desc())
        ).all()
    if current_user.role == UserRole.CLINICIAN:
        return db.exec(
            select(Appointment)
            .where(Appointment.clinician_id == current_user.id)
            .order_by(Appointment.created_at.desc())
        ).all()
    raise HTTPException(status_code=403, detail="Access forbidden")


@router.post("/appointments", status_code=status.HTTP_201_CREATED)
async def create_appointment(
    payload: AppointmentCreate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Appointment:
    clinician = db.get(User, payload.clinician_id)
    if not clinician or clinician.role != UserRole.CLINICIAN:
        raise HTTPException(status_code=404, detail="Selected clinician not found")

    appt = Appointment(
        patient_id=current_user.id,
        clinician_id=clinician.id,
        clinician_name=clinician.display_name,
        appointment_date=payload.appointment_date,
        time_slot=payload.time_slot,
        reason=payload.reason.strip(),
        status=AppointmentStatus.REQUESTED,
    )
    db.add(appt)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="APPOINTMENT_REQUESTED",
        resource_type="appointment",
        resource_id=str(appt.id),
    )
    db.commit()
    db.refresh(appt)
    return appt


@router.patch("/appointments/{appointment_id}")
async def update_appointment(
    appointment_id: UUID,
    payload: AppointmentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> Appointment:
    appt = db.get(Appointment, appointment_id)
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appt.patient_id != current_user.id and appt.clinician_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access forbidden")

    if payload.appointment_date is not None:
        appt.appointment_date = payload.appointment_date
    if payload.time_slot is not None:
        appt.time_slot = payload.time_slot
    if payload.status is not None:
        appt.status = payload.status
    if payload.notes is not None:
        appt.notes = payload.notes
    appt.updated_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="APPOINTMENT_UPDATED",
        resource_type="appointment",
        resource_id=str(appt.id),
        details={"status": appt.status.value},
    )
    db.commit()
    db.refresh(appt)
    return appt


@router.get("/emergency-contacts")
async def list_emergency_contacts(
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> List[EmergencyContact]:
    return db.exec(
        select(EmergencyContact)
        .where(EmergencyContact.patient_id == current_user.id)
        .order_by(EmergencyContact.is_primary.desc(), EmergencyContact.created_at.asc())
    ).all()


@router.post("/emergency-contacts", status_code=status.HTTP_201_CREATED)
async def create_emergency_contact(
    payload: EmergencyContactCreate,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> EmergencyContact:
    contact = EmergencyContact(
        patient_id=current_user.id,
        name=payload.name.strip(),
        relationship=payload.relationship.strip(),
        phone=payload.phone.strip(),
        is_primary=payload.is_primary,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/emergency-contacts/{contact_id}")
async def delete_emergency_contact(
    contact_id: UUID,
    current_user: User = Depends(require_patient),
    db: Session = Depends(get_session),
) -> Dict[str, str]:
    contact = db.get(EmergencyContact, contact_id)
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    if contact.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access forbidden")
    db.delete(contact)
    db.commit()
    return {"status": "deleted"}
