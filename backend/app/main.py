"""RESPONDA Backend — FastAPI application entry point."""

from __future__ import annotations

import hmac
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.db import init_db
from app.ai.model_loader import load_model
from app.api.v1.router import api_router

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

_CSRF_EXEMPT_PATHS = frozenset(
    {
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/auth/logout",
    }
)
_STATE_CHANGING_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: initialize DB, ensure upload dir exists, load AI model."""
    os.makedirs(settings.upload_dir, exist_ok=True)
    logger.info("Upload directory: %s", os.path.abspath(settings.upload_dir))
    init_db()
    logger.info("Database initialized successfully.")
    load_model()
    yield
    logger.info("RESPONDA shutting down.")


app = FastAPI(
    title="RESPONDA API",
    description="AI-assisted healthcare coordination platform. Beyond Detection. Towards Connected Care.",
    version="0.2.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
)


@app.middleware("http")
async def security_and_csrf_middleware(request: Request, call_next):
    """
    1. Enforce double-submit CSRF protection on cookie-authenticated state-changing requests.
    2. Attach standard security headers on all responses.
    """
    if (
        request.method in _STATE_CHANGING_METHODS
        and request.url.path.startswith("/api/")
        and request.url.path not in _CSRF_EXEMPT_PATHS
    ):
        has_cookie_auth = bool(request.cookies.get("access_token"))
        has_bearer_header = (request.headers.get("authorization") or "").startswith("Bearer ")
        if has_cookie_auth and not has_bearer_header:
            csrf_cookie = request.cookies.get("csrf_token") or ""
            csrf_header = request.headers.get("x-csrf-token") or ""
            if not csrf_cookie or not csrf_header or not hmac.compare_digest(csrf_cookie, csrf_header):
                return JSONResponse(
                    status_code=status.HTTP_403_FORBIDDEN,
                    content={"detail": "CSRF validation failed."},
                )

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


app.include_router(api_router, prefix="/api/v1")

# Serve built frontend SPA in single-container production mode (never serves uploads/)
_frontend_dist = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist")
)
if os.path.isdir(_frontend_dist):
    _assets_dir = os.path.join(_frontend_dist, "assets")
    if os.path.isdir(_assets_dir):
        app.mount("/assets", StaticFiles(directory=_assets_dir), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Not Found")
        candidate = os.path.abspath(os.path.join(_frontend_dist, full_path))
        if candidate.startswith(_frontend_dist + os.sep) and os.path.isfile(candidate):
            return FileResponse(candidate)
        index_file = os.path.join(_frontend_dist, "index.html")
        return FileResponse(index_file)
