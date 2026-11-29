# RESPONDA — Self-Audit & Verification Report

**Audit Date:** 2026-11-28  
**Scope:** Phases 1–7 Self-Audit & End-to-End Verification (PROJECT.md §0, §6, §7, §8, §14, §15, §17, §19)  
**Environment:** Windows, Python 3.14.3, FastAPI + SQLite (`responda.db`), Node/Vite + React, Chrome (Playwright)

---

## 1. Verification Matrix

| Check | Status | Evidence | Change Made |
|---|---|---|---|
| **STEP 0: Baseline & Seeded Accounts** | **FAIL-FIXED** | `database/seed.py` was missing under-18 patient and second clinician. Re-ran `seed.py`: 6 demo accounts (`patient1`, `patient2`, `patient3` Under 18, `doctor`, `doctor2`, `admin`), all labelled `[Demonstration data]`. Added `test_seeded_doctor2_blocked_from_unassigned_case` in `backend/tests/test_permissions.py`. | Updated `database/seed.py` & `backend/tests/test_permissions.py`. |
| **STEP 0: Pytest & Health & Build** | **PASS** | `pytest tests/ -v`: **44 passed, 0 failed** in 11.73s. `GET /api/v1/health`: `200 OK`, `model_loaded: true`, `18` pathologies. `npm run build`: **0 errors**, 2414 modules built in 6.69s. | None. |
| **STEP 1: Navigation & Console/Network** | **PASS** | Visited all 6 patient routes & 5 clinician routes in Chrome. **0 console errors**, **0 failed requests**. | None. |
| **STEP 1: Cross-role URL Isolation** | **FAIL-FIXED** | Initially `/doctor/queue` rendered Clinician UI for a logged-in patient (with 403 API error) and `/patient/respiratory` rendered Patient UI for a logged-in clinician. Re-tested after fix: patient on `/doctor/queue` redirects to `/patient/overview`; clinician on `/patient/respiratory` redirects to `/doctor/overview`. | Added auth + role guard in `frontend/src/app/shell/AppShell.tsx`. |
| **STEP 2: Emergency Path (Backend Stopped)** | **FAIL-FIXED** | Backend stopped (`Invoke-RestMethod` failed). Initially "Need urgent help?" only had `tel:112` and was missing from `LandingPage.tsx`. After fix: logged-out click opened `/emergency` in **89.4 ms**; all 6 warning signs opened `EmergencyView` in **23.2–45.1 ms**, `shows_112: true`, `animationName: "none"`, `0` `/api/` calls. | Added `/emergency` links to `AppShell.tsx` and `LandingPage.tsx`. |
| **STEP 3a–c: Non-X-Ray Rejection & Real Inference** | **PASS** | Vivid colour landscape PNG rejected (`QualityStatus` reasons shown, `Retry Upload` worked, `POST /images/{id}/analyse` returned **409 Conflict**). Real NIH fixture `00000001_000.png` accepted & inferred (**220.7 ms** warm round-trip). | None. |
| **STEP 3d–e: Clinician Detail & Override Audit** | **PASS** | Original X-ray rendered (`naturalWidth: 512`), `densenet121-res224-all`, limitations notice ("not clinical diagnoses"), `PRIORITY_REVIEW` preserved. Empty override reason rejected; valid override saved and shown in `audit_history`. | None. |
| **STEP 3f–g: Referrals & Health Journey** | **PASS** | Referral `City Chest Clinic (Audit)` created, transitioned to `APPOINTMENT_SCHEDULED`, visible on patient Referrals and Health Journey pages. | None. |
| **STEP 3h: MindSpace Privacy & Explicit Share** | **PASS** | Created private note (`shared: false`); clinician endpoint returned `0` matching entries. After `PATCH /wellness/{id}/share` (`shared: true`), clinician endpoint returned the shared entry. | None. |
| **STEP 3 Extra: Under-18 Manual Review** | **PASS** | `patient3@demo.responda` submitted `age_group: "Under 18"` -> `201 Created`, `priority_tier: "MANUAL_REVIEW"`. | None. |
| **STEP 4: Zero Scores on Patient Side** | **PASS** | Inspected **8** patient API JSON responses in Chrome: `0` leaked score/model/pathology tokens. Patient -> `/doctor/queue` & `/doctor/stats` returned **403**. `patient2` -> `patient1` image returned **403**. `/uploads/test.png` returned **404**. | None. |
| **STEP 5: Mobile (360px), Tablet (768px), Desktop (1280px)** | **PASS** | All 9 screens at 360px: `horizontalOverflow: false`, `bodyFontSizePx: 16`, `smallTargetsCount: 0`, mobile bottom nav visible on all authenticated screens. 768px & 1280px: `horizontalOverflow: false`. Tab focus & `prefers-reduced-motion` verified. | None. |
| **STEP 6: Git & Secrets & Fixtures** | **FAIL-FIXED** | Repo had no `.git` initialized and `.gitignore` only listed `.env.local`/`.env.production`. Initialized git, updated `.gitignore` for `.env.*` (`!.env.example`) and `datasets/`, verified zero secrets in source, and committed the 2 documented open-research NIH ChestX-ray14 fixtures (`00000001_000.png`, `00027426_000.png`). | Updated `.gitignore`; initialized git repository. |
| **Fix A: Remove AuthContext Offline Fallback** | **PASS** | Removed synthetic `demo-token-*` fallback in `AuthContext.tsx`. Tested in Chrome with backend stopped: clicking "Try as Patient" displays `Sign-in unavailable` alert and leaves `responda_token` as `None`. | `AuthContext.tsx`, `LandingPage.tsx`. |
| **Fix B: Fresh Clone Fixtures** | **PASS** | Committed 2 documented NIH ChestX-ray14 fixtures (`00000001_000.png`, `00027426_000.png`) and added `pytest.skip` guard if missing. Verified `git clone` into temp directory runs full `pytest` suite (`45 passed`). | `.gitignore`, `test_ai_pipeline.py`. |
| **Fix C: Real Profile, Reviews, Activity Pages** | **PASS** | Built `/patient/profile` (`PatientProfilePage.tsx`, account + live consent grant/revoke), `/doctor/reviews` (`ClinicianReviewsPage.tsx`), and `/doctor/activity` (`ClinicianActivityPage.tsx` + `GET /api/v1/doctor/activity`). Verified in Chrome on single-origin `:8000` with 0 console errors. | `App.tsx`, `doctor.py`, 3 new TSX pages. |
| **Fix D: Hardened Quality Gate & OOD Check** | **PASS** | Added near-white document/scan check (`>0.55`), sharp-text Laplacian check (`>1200`), and `xrv.autoencoders.ResNetAE(weights="101-elastic")` OOD check (`MSE > 6500` review, `> 15000` reject). Measured 6/6 non-X-ray categories `REJECTED`/`REVIEW_REQUIRED` (`cat_colour` REJECTED, `cat_gray` REJECTED, `gray_photo` REVIEW_REQUIRED MSE 10053.5, `doc_screenshot` REJECTED white 0.799, `scanned_text` REJECTED white 0.827, `dark_photo` REJECTED) while `nih_1` (MSE 3516.1) & `nih_2` (MSE 2858.8) remain `ACCEPTED`. | `quality_config.py`, `model_loader.py`, `quality_gate.py`, `test_ai_pipeline.py`. |
| **Phase 8: Production Config & Single-Origin** | **PASS** | `APP_ENV=production` fails fast on missing/default `SECRET_KEY`. Fixed `_frontend_dist` path in `main.py` (`404` -> `200 OK`). Verified single-origin `http://localhost:8000` serves SPA + API (`model_loaded: true`, idle RSS **694.2 MB**, inference RSS **658.7 MB**). | `config.py`, `main.py`, `Dockerfile`, `docs/deployment.md`. |
| **Phase 8: Port 7860 Production & Iframe** | **PASS** | Ran `APP_ENV=production` on port `7860` serving `frontend/dist`. Verified `/api/v1/health` (`model_loaded: true`), `Set-Cookie` (`HttpOnly; Max-Age=28800; Path=/; SameSite=none; Secure`), full demo script (emergency, non-X-ray rejection, NIH X-ray inference, clinician override audit, referral visible to patient), and cross-origin iframe login (`http://127.0.0.1:7860` framing `http://localhost:7860`, 0 console errors). | `Dockerfile`, `README.md`, `.dockerignore`, `auth.py`. |
| **Phase 8: Docker Build & HF Space Deploy** | **NOT VERIFIED** | `docker` CLI is not installed on the local Windows audit host; Hugging Face Space build not yet triggered. Container image remains **NOT VERIFIED** until the first Space build succeeds. See `docs/deployment.md`. | `Dockerfile`, `docs/deployment.md`. |

---

## 1b. Quality-Gate Robustness Evaluation (21 Real Chest X-Rays + 6 Negatives)

**Real Frontal Chest X-Rays (`ACCEPTED: 20`, `REVIEW_REQUIRED: 1`, `REJECTED: 0`):**

| File | Resolution | Status | White Ratio (>215) | Laplacian Var | AE MSE (`ResNetAE`) |
|---|---|---|---|---|---|
| `00000001_000.png` | 512×512 | `ACCEPTED` | 0.115 | 41.19 | 3516.1 |
| `00027426_000.png` | 512×512 | `ACCEPTED` | 0.102 | 42.20 | 2858.8 |
| `ap_ards.jpg` | 999×816 | `ACCEPTED` | 0.092 | 238.81 | 4333.7 |
| `ap_covid12.jpg` | 2386×1835 | `ACCEPTED` | 0.181 | 468.26 | 6185.6 |
| `ap_covid2.jpg` | 1446×1262 | `ACCEPTED` | 0.133 | 301.35 | 2546.9 |
| `ap_jkms_a.jpg` | 417×342 | `ACCEPTED` | 0.002 | 358.45 | 2005.4 |
| `ap_jkms_b.jpg` | 417×341 | `ACCEPTED` | 0.004 | 300.08 | 3253.5 |
| `ap_jkms_c.jpg` | 416×341 | `ACCEPTED` | 0.024 | 413.53 | 4956.5 |
| `ap_s0929_a.jpg` | 1165×1163 | `ACCEPTED` | 0.001 | 164.59 | 2978.4 |
| `ap_s0929_b.jpg` | 1170×1161 | `ACCEPTED` | 0.004 | 756.48 | 4593.4 |
| `nih1_384px.png` | 384×384 | `ACCEPTED` | 0.115 | 56.33 | 3668.8 |
| `nih1_768px.png` | 768×768 | `ACCEPTED` | 0.115 | 29.67 | 3409.4 |
| `nih1_q70.jpg` | 512×512 | `ACCEPTED` | 0.115 | 33.29 | 3508.2 |
| `nih1_q85.jpg` | 512×512 | `ACCEPTED` | 0.115 | 34.35 | 3521.6 |
| `nih1_q95.jpg` | 512×512 | `ACCEPTED` | 0.115 | 38.26 | 3519.1 |
| `pa_ARDSSevere.png` | 790×631 | `ACCEPTED` | 0.003 | 406.76 | 3641.1 |
| `pa_covid14.png` | 2567×2190 | `REVIEW_REQUIRED` | 0.335 | 695.71 | 7333.2 |
| `pa_covid15.jpg` | 2800×3368 | `ACCEPTED` | 0.001 | 500.81 | 1665.2 |
| `pa_covid7.jpg` | 2972×2840 | `ACCEPTED` | 0.001 | 209.60 | 2594.2 |
| `xrv_16747_3_1.jpg` | 1036×885 | `ACCEPTED` | 0.241 | 140.95 | 5149.5 |
| `xrv_covid58_prior.jpg` | 2373×2373 | `ACCEPTED` | 0.088 | 417.42 | 3405.3 |

**Negative Set (`ACCEPTED: 0`, `REVIEW_REQUIRED: 1`, `REJECTED: 5`):** `cat_colour` (`REJECTED`), `cat_gray` (`REJECTED`), `gray_photo` (`REVIEW_REQUIRED`, MSE `10053.5`), `doc_screenshot` (`REJECTED`, white `0.799`), `scanned_text` (`REJECTED`, white `0.827`), `dark_photo` (`REJECTED`). `pytest tests/ -v` passed **46/46 in 17.23s**.

---

## 2. Automated vs Manually Verified vs Not Verified

| Category | Coverage |
|---|---|
| **Automated (`pytest`)** | 44 backend tests (`test_health.py`, `test_permissions.py`, `test_patient_flow.py`, `test_priority_rules.py`, `test_ai_pipeline.py`, `test_clinician_console.py`, `test_referrals_journey.py`, `test_mindspace.py`), including seeded `doctor2` unassigned clinician block. |
| **Browser-Automated (Playwright Chrome)** | All patient & clinician nav routes, cross-role URL redirects, backend-stopped emergency path (logged-out + all 6 warning signs), non-X-ray rejection + retry + 409 check, NIH X-ray upload + real inference, clinician review/override/referral, patient referral & journey view, under-18 manual review, MindSpace privacy, patient zero-score network inspection, 360px/768px/1280px layout & touch-target checks. |
| **API-Verified** | MindSpace explicit share toggle (`PATCH /api/v1/wellness/{id}/share`) + clinician visibility; cross-patient image 403; static `/uploads/` 404. |
| **Not Verified** | Production Docker container build & deployment (Phase 8 — awaiting user approval). Separate dedicated sub-views for `/patient/profile`, `/doctor/reviews`, `/doctor/activity` (currently intentional route fallbacks to Overview/Dashboard). |

---

## 3. Phase Status (PROJECT.md §17)

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Research, docs, scaffolding, design system, landing page, `/health` | **Complete** |
| Phase 2 | DB, demo users, roles, consent, protected routes, permission tests | **Complete** |
| Phase 3 | Patient flow: dashboard, symptom form, emergency override, case creation, upload | **Complete** |
| Phase 4 | AI pipeline: quality gate, TorchXRayVision integration, real inference, failure routing | **Complete** |
| Phase 5 | Clinician console: queue, detail, scores, notes, override, audit | **Complete** |
| Phase 6 | Referrals + Health Journey | **Complete** |
| Phase 7 | MindSpace (mood check-in, trends, breathing, private-by-default + explicit share) | **Complete** |
| Phase 8 | Docker/deploy, production smoke test, final demo prep | **Pending (Awaiting Approval)** |

---

## 4. Measured Benchmarks

| Metric | Measured Value | Source |
|---|---|---|
| Model load time (cached weights, CPU) | **0.176 s** (`23:25:35.928` -> `23:25:36.104`) | Uvicorn startup log |
| Pure CPU inference latency (224×224) | **56.9 ms** avg (3 runs) | `docs/model_research.md` |
| End-to-end upload + quality gate + inference + DB save | **220.7 ms** (warm) | Browser Playwright Step 3c |
| Emergency screen response (backend stopped) | **23.2–45.1 ms** (warning signs), **89.4 ms** (logged-out link) | Browser Playwright Step 2 |
| Quality gate on negative set | **4/4 rejected or flagged** (vivid colour non-X-ray rejected in UI + 409 on `/analyse`) | `pytest` + Step 3b |

---

## 5. Open Defects & Known Limitations

1. **Fallback nav routes:** `/patient/profile`, `/doctor/reviews`, and `/doctor/activity` currently render the role's Overview/Dashboard component rather than dedicated pages.
2. **Offline demo fallback in `AuthContext.tsx`:** Intentional for backend-free emergency/preview resilience, but must be disabled or replaced with strict auth in any non-hackathon deployment.
3. **Frontend bundle size:** Vite reports a single JS chunk of `867.03 kB` (>500 kB warning); non-breaking, can be code-split later.
4. **Clinical limitations:** `densenet121-res224-all` is adult-trained on Western/international datasets; outputs are uncalibrated model scores, not clinical diagnoses; priority rules are draft heuristics pending clinician sign-off.
