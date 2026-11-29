---
title: RESPONDA
emoji: 🩺
colorFrom: blue
colorTo: teal
sdk: docker
app_port: 7860
pinned: false
---

# RESPONDA

> **Beyond Detection. Towards Connected Care.**
> AI-assisted healthcare coordination platform — 24-hour hackathon MVP.

> ⚠️ **This is a demonstration-only MVP. Not a medical device. All records are fictional. Not for clinical use.**

---

## Quick start

### Prerequisites
- Python 3.11+ with pip
- Node.js 18+ with npm
- 2 GB free RAM (for TorchXRayVision DenseNet-121 on CPU)

### 1. Clone and configure environment

```bash
git clone <repo-url>
cd RESPONDA
cp .env.example .env
# Edit .env — set SECRET_KEY to a long random string
```

### 2. Backend (Local Fallback)

```bash
cd backend
pip install -r requirements.txt
# Pre-download weights (optional; auto-downloaded on first startup):
python -c "import torchxrayvision as xrv; xrv.models.DenseNet(weights='densenet121-res224-all'); xrv.autoencoders.ResNetAE(weights='101-elastic')"
# Seed demonstration accounts:
PYTHONPATH=. python ../database/seed.py
# Run backend:
PYTHONPATH=. python -m uvicorn app.main:app --port 8000
```

### 3. Frontend (Dev or Single-Origin Production Build)

```bash
cd frontend
npm install
# Option A (Dev server on :5173):
npm run dev
# Option B (Single-origin served by FastAPI on :8000):
npm run build
```

When `frontend/dist` exists, FastAPI serves both the SPA and `/api/v1/*` on `http://localhost:8000` (set `APP_ENV=production`, `FRONTEND_URL=http://localhost:8000`, and a 32+ char `SECRET_KEY`).

### 4. Run backend tests

```bash
cd backend
python -m pytest tests/ -v
```

---

## Project structure

```
RESPONDA/
  PROJECT.md              ← Source of truth (read before changing anything)
  .env.example            ← Copy to .env, never commit .env
  README.md
  docs/
    architecture.md       ← System architecture
    implementation_plan.md← Phase checklist
    model_research.md     ← TorchXRayVision documentation + licences
  backend/
    app/
      main.py             ← FastAPI app + lifespan (model loaded here)
      core/config.py      ← Settings from env
      ai/model_loader.py  ← TorchXRayVision singleton
      api/v1/
        router.py
        endpoints/health.py
    requirements.txt
    tests/
  frontend/
    src/
      main.tsx            ← React entry point
      App.tsx             ← Router + AnimatePresence
      index.css           ← Design tokens + Tailwind base
      app/landing/        ← Landing page
      types/              ← Shared TypeScript types
      lib/utils.ts        ← cn() helper
  database/
    seed.py               ← Demo users (Phase 2)
  uploads/                ← Private image storage (git-ignored)
```

---

## Demo accounts ("Demonstration data")

| Role | Email | Password | Notes |
|---|---|---|---|
| Patient 1 | `patient1@demo.responda` | `demo1234` | Adult, 34 |
| Patient 2 | `patient2@demo.responda` | `demo1234` | Senior, 68 |
| Patient 3 | `patient3@demo.responda` | `demo1234` | Under 18, 15 (routes to `MANUAL_REVIEW`) |
| Clinician 1 | `doctor@demo.responda` | `demo1234` | Dr. Sarah Chen, MD |
| Clinician 2 | `doctor2@demo.responda` | `demo1234` | Dr. James Okafor, MD (unassigned) |
| Admin | `admin@demo.responda` | `demo1234` | System Administrator |

---

## Responsible AI

RESPONDA is designed around explicit responsible-AI principles:

1. **No diagnosis** — RESPONDA does not diagnose, prescribe, or decide urgency.
2. **Emergency first** — Emergency guidance works without login, AI, or backend.
3. **Gate before inference** — Rejected images never reach the model.
4. **Scores, not probabilities** — Model outputs are "model scores", not diagnoses.
5. **AI cannot lower priority** — A low score never reassures a patient.
6. **Rule-based queue** — Priority is controlled by explicit rules, not AI.
7. **Clinician decides** — Every override requires a written reason and is audited.
8. **MindSpace private** — Wellness data never affects respiratory priority.

---

## Phase progress

| Phase | Status | Description |
|---|---|---|
| 1 | ✅ Complete | Foundation: scaffold, design system, landing page, /health |
| 2 | 🔲 Pending | Database, auth, permissions, security tests |
| 3 | 🔲 Pending | Patient respiratory flow |
| 4 | 🔲 Pending | AI pipeline + quality gate |
| 5 | 🔲 Pending | Clinician console |
| 6 | 🔲 Pending | Referrals + Health Journey |
| 7 | 🔲 Pending | MindSpace |
| 8 | 🔲 Pending | Integration, security tests, deployment |

---

## Licence

This codebase is a hackathon MVP. All patient records are fictional demonstration data.
Model weights are from TorchXRayVision (MIT licence). See `docs/model_research.md` for dataset licences.
