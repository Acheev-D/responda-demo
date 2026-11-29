# RESPONDA — Deployment Guide (Hugging Face Spaces Docker SDK & Local Fallback)

## 1. Architecture Summary (Single-Container)

RESPONDA runs as a single origin service (`Dockerfile`) configured for Hugging Face Spaces (`README.md` YAML front matter: `sdk: docker`, `app_port: 7860`):
- **Frontend:** Built with Vite (`npm run build` -> `frontend/dist`) and served directly by FastAPI (`backend/app/main.py`) on port `7860` (`/assets/*` + SPA fallback).
- **Backend:** FastAPI + SQLModel + CPU PyTorch + TorchXRayVision (`densenet121-res224-all` + `ResNetAE 101-elastic` OOD check).
- **Security & Auth:**
  - Runs as non-root user `responda` (**UID 1000**, matching Hugging Face Spaces).
  - `APP_ENV=production` fails fast at startup if `SECRET_KEY` is missing, shorter than 32 characters, or starts with `CHANGE-ME`.
  - CORS is locked to `FRONTEND_URL`.
  - Session cookies use `HttpOnly; SameSite=None; Secure` in `APP_ENV=production` so both direct HTTPS URL access and cross-origin iframe embedding on `huggingface.co` work, alongside `Authorization: Bearer` headers.
  - Both **direct URL** (`http://localhost:7860`) and **cross-origin iframe** (`http://127.0.0.1:7860` framing `http://localhost:7860`) login were verified in Chrome.
  - Persistent paths are configurable via `DATABASE_URL` and `UPLOAD_DIR` (`/app/data` and `/app/uploads`, writable by UID 1000).
  - Demo data ("Demonstration data") is seeded idempotently on every container startup (`python database/seed.py`).

---

## 2. Host Resource, Timeout & Disk Requirements

| Resource | Measured / Recommended | Notes |
|---|---|---|
| **RAM** | **694 MB idle / ~659–750 MB during inference** (recommend **1.5 GB – 2 GB RAM** minimum; HF Spaces CPU Basic 16 GB RAM is ample) | Both `DenseNet-121` and `ResNetAE(101-elastic)` are loaded once at startup into CPU memory. |
| **CPU** | 1–2 vCPU | CPU inference averages **56.9 ms** (DenseNet-121) + **~140 ms** (ResNetAE OOD check). |
| **Startup Timeout** | **≥ 30 s** (weights pre-baked in `/opt/xrv_cache`) | Pre-baked during `docker build`, so container startup does not download weights at runtime. |
| **Request Timeout** | **≥ 15 s** | Upload + quality gate + inference round-trip takes **~220 ms** warm. |
| **Disk / Persistence** | Mount persistent storage for `/app/data` and `/app/uploads` (or note HF Spaces free tier resets ephemeral disk on Space restart/sleep). | Demo accounts re-seed automatically on every startup; uploaded cases on ephemeral storage reset on Space rebuild/sleep unless HF Persistent Storage is enabled. |

---

## 3. Hugging Face Spaces Deployment Steps (Commands to Run)

> **Verification Notice:** `docker` is not installed on the local Windows audit workstation, so the container image build itself is **NOT VERIFIED** until your first Hugging Face Space build succeeds. Production single-origin serving (`APP_ENV=production` on port `7860`) was verified directly on the host.

1. **Create a new Docker Space on Hugging Face** (e.g. `https://huggingface.co/new-space`, select **Docker** SDK, **Blank** template), or via CLI:
   ```bash
   pip install huggingface_hub
   huggingface-cli login
   huggingface-cli repo create responda --type space --space_sdk docker
   ```

2. **Add Space Secrets & Variables** in **Space Settings → Variables and secrets** (never commit secrets to git):
   - **Secret** `SECRET_KEY`: generate a 32+ char random string (`python -c "import secrets; print(secrets.token_hex(32))"`).
   - **Variable** `APP_ENV`: `production`
   - **Variable** `FRONTEND_URL`: `https://<your-username>-responda.hf.space`

3. **Push the repository to the Space remote**:
   ```bash
   git remote add space https://huggingface.co/spaces/<your-username>/responda
   git push space master:main
   ```

4. **Verify after the Space build completes:**
   - Open `https://<your-username>-responda.hf.space/api/v1/health` -> confirm `"status": "ok"` and `"model_loaded": true`.
   - Test login both directly at `https://<your-username>-responda.hf.space` and inside the `huggingface.co/spaces/...` iframe.

---

## 4. Verified Local Fallback (Without Docker)

See `README.md` for the exact tested local commands (verified from a fresh `git clone`).
