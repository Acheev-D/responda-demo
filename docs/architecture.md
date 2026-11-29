# RESPONDA — System Architecture

> **Document status:** Phase 1. Updated as implementation progresses.

---

## 1. Overview

RESPONDA is a single-container, full-stack healthcare coordination platform for the 24-hour hackathon MVP. It follows a strict client–server architecture with server-side authorization on every protected route.

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser / Mobile                     │
│                   React + Vite + TypeScript                 │
│         (Tailwind, shadcn/ui, Motion, Lucide, Recharts)     │
└────────────────────────┬────────────────────────────────────┘
                         │  HTTPS REST  /api/v1
                         │  httpOnly cookie (session JWT)
┌────────────────────────▼────────────────────────────────────┐
│                    FastAPI Backend                           │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐  │
│  │  Auth / RBAC │  │  API Routes  │  │  Priority Engine  │  │
│  └──────────────┘  └──────┬───────┘  └───────────────────┘  │
│                           │                                  │
│  ┌────────────────────────▼──────────────────────────────┐  │
│  │                    Service Layer                       │  │
│  │  ┌──────────┐  ┌───────────────┐  ┌────────────────┐  │  │
│  │  │  Cases   │  │  AI Pipeline  │  │  Referrals     │  │  │
│  │  └──────────┘  └───────┬───────┘  └────────────────┘  │  │
│  └──────────────────────── │ ────────────────────────────┘  │
│                            │                                  │
│  ┌─────────────────────────▼──────────────────────────────┐  │
│  │          AI Layer (torchxrayvision)                    │  │
│  │   Quality Gate → TorchXRayVision DenseNet-121          │  │
│  │   Model loaded once at startup, eval(), no_grad()      │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                               │
│  ┌──────────────┐    ┌──────────────────────────────────┐    │
│  │  SQLite DB   │    │  Private uploads/ directory      │    │
│  │  (SQLModel)  │    │  Random UUID filenames           │    │
│  └──────────────┘    │  Never served statically         │    │
│                      └──────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

### Frontend
| Technology | Version (target) | Purpose |
|---|---|---|
| React | 18.x | UI framework |
| Vite | 5.x | Build tool and dev server |
| TypeScript | 5.x | Type safety |
| Tailwind CSS | 3.x | Utility styling |
| shadcn/ui | latest | Accessible component library |
| motion/react | 11.x | Animations (restrained, purposeful) |
| Lucide React | latest | Icons |
| Recharts | 2.x | Charts (clinician dashboard, MindSpace trends) |
| React Router | 6.x | Client-side routing |
| TanStack Query | 5.x | Server state management |
| React Hook Form | 7.x | Form handling |
| Zod | 3.x | Schema validation |

### Backend
| Technology | Version (target) | Purpose |
|---|---|---|
| Python | 3.11+ | Runtime |
| FastAPI | 0.111+ | Web framework |
| Pydantic v2 | 2.x | Schema validation and serialisation |
| SQLModel | 0.0.19+ | ORM (wraps SQLAlchemy + Pydantic) |
| SQLite | built-in | Hackathon database |
| PyTorch | 2.x (CPU) | Model runtime |
| TorchXRayVision | 0.0.32+ | Pre-trained DenseNet-121 weights |
| OpenCV (headless) | 4.x | Image quality checks (Laplacian variance) |
| NumPy | 1.x / 2.x | Array operations |
| Pillow | 10.x | Image loading, EXIF stripping, format validation |
| pytest | 8.x | Test framework |
| python-jose / itsdangerous | latest | Session tokens |
| argon2-cffi | latest | Password hashing |

---

## 3. Data Flow

### Patient Submission Flow
```
Patient login → Consent → Emergency questions
  ↓ (warning sign)              ↓ (no warning sign)
Emergency screen             Symptom form
(static, no AI, no network)   ↓
                           X-ray upload (optional)
                               ↓
                           Quality Gate (server-side)
                           ┌─────────────────────────┐
                           │ REJECTED → no inference  │
                           │ REVIEW_REQUIRED → manual │
                           │ ACCEPTED → inference     │
                           └─────────────────────────┘
                               ↓ (ACCEPTED only)
                           TorchXRayVision inference
                               ↓
                           Scores stored (clinician-only)
                               ↓
                           Priority engine (rule-based)
                               ↓
                           Clinician queue
```

### Clinician Review Flow
```
Clinician login → Queue (priority-sorted)
  ↓
Case detail: symptoms + X-ray + quality status + AI scores + limitations
  ↓
Review notes + optional priority override (requires reason → audit log)
  ↓
Optional referral creation
  ↓
Patient sees update in Health Journey
```

---

## 4. Security Architecture

- **Authentication:** httpOnly secure-cookie containing a signed JWT. Session created server-side at login.
- **Authorisation:** Every protected route runs: `authenticate → check_role → check_ownership → check_consent`.
- **Image access:** No static file serving of uploads. Images served only through `/api/v1/images/{id}` with full auth check.
- **Score isolation:** Separate Pydantic response schemas per role. Patient schemas have no score fields.
- **Audit log:** Immutable append-only table; every override and sensitive action logged.
- **Secrets:** From environment variables only. `.env` is git-ignored. `.env.example` is committed.

---

## 5. Priority Engine (Rule-Based, Not AI)

Located in `backend/app/services/priority_rules.py`. All rules are labelled DRAFT.

| Tier | Trigger | Note |
|---|---|---|
| EMERGENCY | Any configured warning sign present | Highest priority |
| PRIORITY_REVIEW | Mild breathing difficulty OR cough ≥14 days OR fever + age 65+ | Draft rules |
| MANUAL_REVIEW | Quality uncertain OR analysis failed OR age <18 | Safety routing |
| ROUTINE | No rule matched | Does NOT mean healthy |

AI scores cannot lower a tier. Clinician override requires written reason + audit entry.

---

## 6. File Storage

- Uploads stored at `{UPLOAD_DIR}/{UUID}.bin` (no original filename preserved).
- EXIF stripped on upload using Pillow.
- Directory is excluded from web serving.
- DB stores only the storage path, not the binary.

---

## 7. Deployment (Hackathon)

Single Docker container:
- CPU PyTorch build (no GPU required).
- TorchXRayVision weights pre-baked at build time (or downloaded on first start and cached).
- SQLite database persisted to a volume mount.
- Uploads directory persisted to a volume mount.
- Single `uvicorn` process serving FastAPI backend + static frontend build.

---

## 8. Known Limitations

- SQLite: not suitable for concurrent production use.
- CPU inference: ~1–5 seconds per image depending on hardware.
- No real authentication (seeded demo accounts only).
- Model not clinically validated by RESPONDA.
- Rules are DRAFT and not approved clinical guidelines.

---

*Last updated: Phase 1 — 2026-11-28*
