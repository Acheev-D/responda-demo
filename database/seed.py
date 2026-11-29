"""RESPONDA Database Seed Script.

Creates fictional demo accounts labeled "Demonstration data" per PROJECT.md §0 & §4:
- Patient 1: patient1@demo.responda (Adult 34, password: demo1234)
- Patient 2: patient2@demo.responda (Senior 68, password: demo1234)
- Patient 3: patient3@demo.responda (Under 18, password: demo1234)  ← PROJECT.md §17 requirement
- Clinician 1: doctor@demo.responda   (password: demo1234)
- Clinician 2: doctor2@demo.responda  (password: demo1234)          ← PROJECT.md §17 requirement
- Admin:     admin@demo.responda    (password: demo1234)
"""

import logging
import uuid
from sqlmodel import Session, select
from app.core.db import engine, init_db
from app.core.security import get_password_hash
from app.models.entities import (
    User,
    UserRole,
    Consent,
    ConsentScope,
    ConsentStatus,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed")

DEMO_USERS = [
    {
        "id": uuid.UUID("11111111-1111-1111-1111-111111111111"),
        "email": "patient1@demo.responda",
        "password": "demo1234",
        "display_name": "Demo Patient One (Adult, 34) [Demonstration data]",
        "role": UserRole.PATIENT,
        "grant_consent": True,
    },
    {
        "id": uuid.UUID("22222222-2222-2222-2222-222222222222"),
        "email": "patient2@demo.responda",
        "password": "demo1234",
        "display_name": "Demo Patient Two (Senior, 68) [Demonstration data]",
        "role": UserRole.PATIENT,
        "grant_consent": True,
    },
    # PROJECT.md §17 requires one patient under 18
    {
        "id": uuid.UUID("55555555-5555-5555-5555-555555555555"),
        "email": "patient3@demo.responda",
        "password": "demo1234",
        "display_name": "Demo Patient Three (Under 18, 15) [Demonstration data]",
        "role": UserRole.PATIENT,
        "grant_consent": True,
    },
    {
        "id": uuid.UUID("33333333-3333-3333-3333-333333333333"),
        "email": "doctor@demo.responda",
        "password": "demo1234",
        "display_name": "Dr. Sarah Chen, MD (Pulmonologist) [Demonstration data]",
        "role": UserRole.CLINICIAN,
        "grant_consent": False,
    },
    # PROJECT.md §17 requires 2 clinicians; doctor2 is unassigned to prove blocking
    {
        "id": uuid.UUID("66666666-6666-6666-6666-666666666666"),
        "email": "doctor2@demo.responda",
        "password": "demo1234",
        "display_name": "Dr. James Okafor, MD (General Practice) [Demonstration data]",
        "role": UserRole.CLINICIAN,
        "grant_consent": False,
    },
    {
        "id": uuid.UUID("77777777-1111-2222-3333-444444444444"),
        "email": "asha@demo.responda",
        "password": "demo1234",
        "display_name": "Sunita Devi (ASHA Community Worker) [Demonstration data]",
        "role": UserRole.ASHA,
        "grant_consent": False,
    },
    {
        "id": uuid.UUID("44444444-4444-4444-4444-444444444444"),
        "email": "admin@demo.responda",
        "password": "demo1234",
        "display_name": "System Administrator [Demonstration data]",
        "role": UserRole.ADMIN,
        "grant_consent": False,
    },
]


def seed_database() -> None:
    """Seed initial demonstration records."""
    init_db()
    with Session(engine) as session:
        for u in DEMO_USERS:
            statement = select(User).where(User.email == u["email"])
            existing = session.exec(statement).first()
            if not existing:
                user = User(
                    id=u["id"],
                    email=u["email"],
                    hashed_password=get_password_hash(u["password"]),
                    display_name=u["display_name"],
                    role=u["role"],
                    is_active=True,
                )
                session.add(user)
                session.commit()
                session.refresh(user)
                logger.info("Seeded user: %s (%s)", user.email, user.role.value)

                # Grant initial respiratory consent for patients
                if u["grant_consent"]:
                    consent = Consent(
                        patient_id=user.id,
                        scope=ConsentScope.RESPIRATORY,
                        consent_status=ConsentStatus.GRANTED,
                    )
                    session.add(consent)
                    session.commit()
                    logger.info("Seeded initial consent for %s", user.email)
            else:
                logger.info("User already exists: %s", u["email"])

    logger.info("Database seeding completed with 'Demonstration data'.")


if __name__ == "__main__":
    seed_database()
