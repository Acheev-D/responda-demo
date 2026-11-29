"""RESPONDA Security: password hashing, JWT token management, CSRF, and rate limiting."""

import secrets
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from jose import jwt
from passlib.context import CryptContext
from app.core.config import settings

pwd_context = CryptContext(schemes=["argon2", "bcrypt"], deprecated="auto")

# In-memory sliding window rate limit store (key -> list of monotonic timestamps)
_RATE_LIMIT_STORE: Dict[str, List[float]] = defaultdict(list)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against the hashed password."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Hash a password with Argon2/bcrypt."""
    return pwd_context.hash(password)


def create_access_token(subject: str | Any, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.access_token_expire_minutes)

    to_encode = {"exp": expire, "sub": str(subject)}
    encoded_jwt = jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)
    return encoded_jwt


def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
        return payload
    except Exception:
        return None


def generate_csrf_token() -> str:
    """Generate a cryptographically random CSRF token."""
    return secrets.token_urlsafe(32)


def check_rate_limit(key: str, max_attempts: int = 30, window_seconds: int = 60) -> None:
    """Enforce sliding-window rate limiting on sensitive endpoints."""
    now = time.monotonic()
    cutoff = now - window_seconds
    attempts = [ts for ts in _RATE_LIMIT_STORE[key] if ts > cutoff]
    if len(attempts) >= max_attempts:
        _RATE_LIMIT_STORE[key] = attempts
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please wait a moment and try again.",
        )
    attempts.append(now)
    _RATE_LIMIT_STORE[key] = attempts
