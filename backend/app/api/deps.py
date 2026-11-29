"""RESPONDA Dependency injection: Authentication, authorization and role enforcement.

Implements server-side checks on EVERY protected route (PROJECT.md §13, §14):
- Valid session / authentication
- Role-based access control (RBAC)
- Resource ownership & clinician assignment
"""

from typing import List, Optional
from uuid import UUID
from fastapi import Cookie, Depends, Header, HTTPException, status
from sqlmodel import Session, select
from app.core.db import get_session
from app.core.security import decode_access_token
from app.models.entities import User, UserRole, Consent, ConsentScope, ConsentStatus


def get_token_from_request(
    access_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> Optional[str]:
    """
    Extract token from httpOnly cookie first, then fallback to Authorization header
    (permitting standard HTTP client testing).
    """
    if access_token:
        # Strip potential 'Bearer ' prefix if present in cookie
        if access_token.startswith("Bearer "):
            return access_token[7:]
        return access_token

    if authorization and authorization.startswith("Bearer "):
        return authorization[7:]

    return None


def get_current_user(
    token: Optional[str] = Depends(get_token_from_request),
    db: Session = Depends(get_session),
) -> User:
    """Retrieve the authenticated user or raise 401 Unauthorized."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated or session expired",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_exception

    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception

    user_id_str: str = payload.get("sub")
    if user_id_str is None:
        raise credentials_exception

    try:
        user_uuid = UUID(user_id_str)
    except ValueError:
        raise credentials_exception

    user = db.get(User, user_uuid)
    if user is None or not user.is_active:
        raise credentials_exception

    return user


class RoleChecker:
    """Enforce user roles on endpoints."""

    def __init__(self, allowed_roles: List[UserRole]):
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted for role '{current_user.role.value}'",
            )
        return current_user


# Role shortcuts
require_patient = RoleChecker([UserRole.PATIENT])
require_clinician = RoleChecker([UserRole.CLINICIAN])
require_asha = RoleChecker([UserRole.ASHA])
require_admin = RoleChecker([UserRole.ADMIN])
require_staff = RoleChecker([UserRole.CLINICIAN, UserRole.ASHA, UserRole.ADMIN])


def check_active_consent(
    patient_id: UUID,
    scope: ConsentScope,
    db: Session,
) -> bool:
    """Check if the patient has granted active consent for the given scope."""
    statement = (
        select(Consent)
        .where(Consent.patient_id == patient_id)
        .where(Consent.scope == scope)
        .where(Consent.consent_status == ConsentStatus.GRANTED)
    )
    consent = db.exec(statement).first()
    return consent is not None
