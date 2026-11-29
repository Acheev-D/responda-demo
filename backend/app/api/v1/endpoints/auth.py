"""RESPONDA Authentication Endpoints.

POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/logout
GET  /api/v1/auth/users/me
"""

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlmodel import Session, select
from app.api.deps import get_current_user
from app.core.config import settings
from app.core.db import get_session
from app.core.security import (
    check_rate_limit,
    create_access_token,
    generate_csrf_token,
    get_password_hash,
    verify_password,
)
from app.models.entities import (
    Consent,
    ConsentScope,
    ConsentStatus,
    User,
    UserRole,
)
from app.schemas.auth import LoginRequest, RegisterRequest, SessionResponse, UserResponse
from app.services.audit_service import record_audit_log

router = APIRouter()


def _set_auth_cookies(response: Response, access_token: str) -> None:
    """Set httpOnly JWT cookie and readable double-submit CSRF cookie."""
    is_prod = settings.app_env.lower() == "production"
    samesite_policy = "none" if is_prod else "lax"
    response.set_cookie(
        key="access_token",
        value=f"Bearer {access_token}",
        httponly=True,
        max_age=60 * 60 * 8,
        samesite=samesite_policy,
        secure=is_prod,
        path="/",
    )
    response.set_cookie(
        key="csrf_token",
        value=generate_csrf_token(),
        httponly=False,
        max_age=60 * 60 * 8,
        samesite=samesite_policy,
        secure=is_prod,
        path="/",
    )


@router.post("/register", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_session),
) -> SessionResponse:
    """Register a new patient account and establish an httpOnly cookie session."""
    client_ip = request.client.host if request.client else "unknown"
    check_rate_limit(f"register:{client_ip}", max_attempts=15, window_seconds=60)

    normalized_email = payload.email.strip().lower()
    existing = db.exec(select(User).where(User.email == normalized_email)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    new_user = User(
        email=normalized_email,
        hashed_password=get_password_hash(payload.password),
        display_name=payload.display_name.strip(),
        role=UserRole.PATIENT,
        is_active=True,
    )
    db.add(new_user)
    db.flush()

    if payload.consent_accepted:
        db.add(
            Consent(
                patient_id=new_user.id,
                scope=ConsentScope.RESPIRATORY,
                consent_status=ConsentStatus.GRANTED,
            )
        )

    record_audit_log(
        db,
        actor_id=new_user.id,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=str(new_user.id),
        details={"role": new_user.role.value, "consent_accepted": payload.consent_accepted},
    )
    db.commit()
    db.refresh(new_user)

    access_token = create_access_token(subject=str(new_user.id))
    _set_auth_cookies(response, access_token)

    return SessionResponse(
        user=UserResponse.model_validate(new_user),
        message="Registration successful",
    )


@router.post("/login", response_model=SessionResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_session),
) -> SessionResponse:
    """Authenticate user, issue httpOnly session + CSRF cookies, and log event."""
    client_ip = request.client.host if request.client else "unknown"
    check_rate_limit(f"login:{client_ip}", max_attempts=30, window_seconds=60)

    normalized_email = payload.email.strip().lower()
    statement = select(User).where(User.email == normalized_email)
    user = db.exec(statement).first()

    if not user or not verify_password(payload.password, user.hashed_password):
        if user:
            record_audit_log(
                db,
                actor_id=user.id,
                action="USER_LOGIN_FAILED",
                resource_type="user",
                resource_id=str(user.id),
                details={"reason": "invalid_credentials"},
            )
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user account",
        )

    access_token = create_access_token(subject=str(user.id))
    _set_auth_cookies(response, access_token)

    record_audit_log(
        db,
        actor_id=user.id,
        action="USER_LOGIN",
        resource_type="user",
        resource_id=str(user.id),
        details={"role": user.role.value},
    )
    db.commit()

    return SessionResponse(
        user=UserResponse.model_validate(user),
        message="Login successful",
    )


@router.post("/logout")
async def logout(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_session),
) -> dict:
    """Clear session and CSRF cookies and record logout."""
    is_prod = settings.app_env.lower() == "production"
    samesite_policy = "none" if is_prod else "lax"
    response.delete_cookie(key="access_token", samesite=samesite_policy, secure=is_prod, path="/")
    response.delete_cookie(key="csrf_token", samesite=samesite_policy, secure=is_prod, path="/")
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="USER_LOGOUT",
        resource_type="user",
        resource_id=str(current_user.id),
    )
    db.commit()
    return {"message": "Logged out successfully"}


@router.get("/users/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Get profile of currently logged-in user."""
    return UserResponse.model_validate(current_user)
