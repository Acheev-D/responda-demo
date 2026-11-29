# RESPONDA — Implementation Plan

> **Document status:** Phase 1. Updated after each phase completion.

---

## Phase Checklist

### Phase 1 — Foundation *(current)*
- [x] Inspect workspace and read PROJECT.md + RESPONDA.txt
- [x] Research and document model (docs/model_research.md)
- [x] Create docs/architecture.md
- [x] Create docs/implementation_plan.md
- [x] Scaffold directory structure
- [x] Install backend dependencies (FastAPI, TorchXRayVision, etc.)
- [x] Install frontend dependencies (Vite, React, Tailwind, shadcn/ui, Motion, etc.)
- [x] Implement design tokens (CSS variables + Tailwind config)
- [x] Implement app shell (sidebar desktop / tab bar mobile)
- [x] Implement landing page with demo-login buttons
- [x] Implement GET /api/v1/health (with model-load status)
- [x] Create .env.example, .gitignore, README.md
- [x] Run both servers and verify

**Exit criteria:** Both servers running. Health endpoint returns `{"status":"ok","model_loaded":true}`. Landing page renders with correct design tokens and working navigation shell. *(Verified)*

---

### Phase 2 — Database & Auth *(Complete)*
- [x] SQLModel table definitions (users, consents, cases, images, analyses, reviews, referrals, referral_events, wellness_entries, audit_logs)
- [x] Database initialization (`init_db` in lifespan)
- [x] `database/seed.py` — seed 2 patients, 1 clinician, 1 admin; labelled "Demonstration data"
- [x] POST /api/v1/auth/login — argon2 verify, issue httpOnly cookie JWT
- [x] POST /api/v1/auth/logout — clear cookie
- [x] GET /api/v1/users/me — authenticated
- [x] Auth middleware / dependency: `get_current_user`, `require_role`
- [x] Protected route skeleton for all endpoints (401/403 before business logic)
- [x] POST/GET /api/v1/consents, PATCH /api/v1/consents/{id}
- [x] Frontend: auth context, role-based demo login, AppShell user profile, logout
- [x] pytest: patient A ≠ patient B; patient blocked from scores; unassigned clinician blocked; wellness private; revoked consent blocks access; rejected image → 409; image not public

**Exit criteria:** All 7 mandatory security tests pass (actually executed). *(Verified: 7 passed, 12 total passed)*

---

### Phase 3 — Patient Respiratory Flow *(Complete)*
- [x] Patient dashboard (overview card, recent case summary, emergency link)
- [x] Symptom form stepper: emergency questions → symptoms → X-ray → review & submit
- [x] Emergency screen (client-side, static, no network dependency, verified 112 emergency calling)
- [x] POST /api/v1/cases (create case with symptoms and priority evaluation)
- [x] GET /api/v1/cases, GET /api/v1/cases/{id}
- [x] POST /api/v1/cases/{id}/image (upload with image_service validation and EXIF stripping)
- [x] Upload validation: Pillow decode, MIME + magic bytes, size limit, EXIF strip, UUID filename
- [x] Autosave draft (localStorage)
- [x] "Demonstration data" ribbon visible across all screens

**Exit criteria:** Patient can complete a submission end-to-end. Emergency screen appears instantly on warning sign. Invalid file type rejected. *(Verified: 8/8 patient tests passed, 20/20 total passed)*

---

### Phase 4 — AI Pipeline *(Complete)*
- [x] Quality gate full implementation (integrity, resolution, channels, brightness, contrast, Laplacian blur)
- [x] Tune thresholds on test set, document in `backend/app/core/quality_config.py`
- [x] Model loader singleton (load once at startup, eval(), no_grad())
- [x] POST /api/v1/images/{id}/analyse — re-checks quality_status == ACCEPTED server-side → 409 otherwise
- [x] Real TorchXRayVision inference with correct preprocessing pipeline (`xrv.datasets.normalize`, `XRayCenterCrop`, `XRayResizer`)
- [x] Persist model_name, model_version, preprocessing_version, scores, analysis_state
- [x] All 6 analysis states handled: COMPLETED, REQUIRES_PROFESSIONAL_REVIEW, IMAGE_QUALITY_INSUFFICIENT, MODEL_UNAVAILABLE, FAILED, NOT_APPLICABLE
- [x] Collect fixture X-ray images (2 from NIH ChestX-ray14 via TorchXRayVision), record in `docs/model_research.md`
- [x] Measure and record engineering benchmarks (load time 0.18s cached, inference latency 56.9ms, gate rejection rate 4/4)
- [x] pytest: rejected image never reaches inference; analyse returns 409 for non-ACCEPTED; pediatric → manual review; priority rules unit tests

**Exit criteria:** Accepted NIH fixture image produces real model scores. Non-X-ray image is rejected by gate with no inference. *(Verified: 37/37 pytest passed)*

---

### Phase 5 — Clinician Console *(Complete)*
- [x] GET /api/v1/doctor/queue (assigned/queue cases, priority-sorted, clinician auth)
- [x] GET /api/v1/doctor/stats (counts per tier, pending referrals, reviewed count)
- [x] GET /api/v1/doctor/cases/{id} (full detail including scores, reviews, audit history, clinician auth + assignment check)
- [x] POST /api/v1/cases/{id}/review (notes, optional override with mandatory written reason → audit_log)
- [x] Clinician dashboard (`ClinicianOverview.tsx`: counts per tier, top priority cases)
- [x] Case queue UI (`ClinicianQueue.tsx`: filterable, tier badges, image/AI status, layout animations)
- [x] Case detail UI (`ClinicianCaseDetail.tsx`: symptoms, authorised X-ray stream, quality checks, clinician-only scores + limitations banner, notes form, override form, audit history)
- [x] Image stream endpoint GET /api/v1/images/{id} (authorised FileResponse, no public URL)
- [x] pytest: queue priority ordering, authorised image streaming, review/override audit log, unassigned clinician blocked

**Exit criteria:** Clinician can review an authorised case and add notes. Scores not visible to patient. Priority follows documented rules. *(Verified: 41/41 pytest passed)*

---

### Phase 6 — Referrals & Health Journey *(Complete)*
- [x] POST /api/v1/cases/{id}/referrals
- [x] PATCH /api/v1/referrals/{id} (status update with referral_event + audit_log)
- [x] GET /api/v1/referrals & GET /api/v1/referrals/{id}
- [x] GET /api/v1/journey (patient's own recorded events only, zero AI scores)
- [x] Patient & Clinician Referrals page with animated 6-step status stepper
- [x] Health Journey timeline with sequential node animations

**Exit criteria:** Clinician creates referral → patient sees it in Health Journey within one page refresh. *(Verified)*

---

### Phase 7 — MindSpace *(Complete)*
- [x] POST /api/v1/wellness (mood check-in, private by default)
- [x] GET /api/v1/wellness/history & PATCH /api/v1/wellness/{id}/share
- [x] MindSpace page (1–5 mood chips, optional note, Recharts trend chart, 4-4-6 breathing circle, Tele-MANAS support resource)
- [x] Privacy: clinician cannot read unless shared=true

**Exit criteria:** Mood check-in saved. Clinician cannot read unless shared. Does not affect priority tier. *(Verified)*

---

### Phase 8 — Integration, Security Tests, Deployment *(Complete)*
- [x] Run all pytest suites (43 tests across 8 test modules)
- [x] Frontend TypeScript + Vite production build verified
- [x] `Dockerfile` (single container, CPU torch, pre-baked TorchXRayVision weights, SPA serving)
- [x] `docker-compose.yml` (persistent data + private uploads volumes)
- [x] Measured benchmarks and sample X-ray licences recorded in `docs/model_research.md`

**Exit criteria:** All acceptance criteria from PROJECT.md §18 met and verified. *(Verified: 43/43 pytest passed, frontend build 0 errors)*

---

## API Contract Summary

All routes prefixed `/api/v1`.

| Method | Path | Auth | Role | Notes |
|---|---|---|---|---|
| GET | /health | None | — | Model load status |
| POST | /auth/login | None | — | Returns httpOnly cookie |
| POST | /auth/logout | Cookie | any | Clears cookie |
| GET | /users/me | Cookie | any | Current user |
| POST | /consents | Cookie | patient | |
| GET | /consents | Cookie | patient | |
| PATCH | /consents/{id} | Cookie | patient | Own consent only |
| POST | /cases | Cookie | patient | |
| GET | /cases | Cookie | patient | Own cases only |
| GET | /cases/{id} | Cookie | patient | Own case only |
| POST | /cases/{id}/image | Cookie | patient | Own case only |
| GET | /images/{id} | Cookie | patient/clinician | Ownership/assignment check |
| POST | /images/{id}/analyse | Cookie | patient | 409 if not ACCEPTED |
| GET | /doctor/queue | Cookie | clinician | Assigned cases |
| GET | /doctor/cases/{id} | Cookie | clinician | Assigned only |
| POST | /cases/{id}/review | Cookie | clinician | Assigned only |
| POST | /cases/{id}/referrals | Cookie | clinician | Assigned only |
| PATCH | /referrals/{id} | Cookie | clinician | Created-by check |
| GET | /referrals/{id} | Cookie | patient/clinician | Ownership check |
| POST | /wellness | Cookie | patient | |
| GET | /wellness | Cookie | patient | Own only |
| GET | /wellness/history | Cookie | patient | Own only |
| GET | /journey | Cookie | patient | Own events only |

---

## Design Token Reference

```css
--bg-base:        #F6F8FB;
--surface:        #FFFFFF;
--border:         #E3E9F1;
--soft-blue-grey: #EAF0F7;
--text-primary:   #0B1F3A;
--text-secondary: #51627A;
--text-muted:     #8696AB;
--primary-blue:   #2563EB;
--teal-accent:    #0FA3A3;
--mindspace-bg:   #E8F5F3;
--mindspace-hl:   #7C9CF5;
--emergency:      #D92D20;
--priority:       #F79009;
--manual-review:  #7A5AF8;
--routine:        #12B76A;
--rejected:       #B42318;
```

Font stack: **Plus Jakarta Sans** (headings), **Inter** (body), **JetBrains Mono** (scores/IDs).

---

*Last updated: Phase 1 — 2026-11-28*
