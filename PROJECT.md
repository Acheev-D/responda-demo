# RESPONDA: PROJECT.md (Source of Truth)

**Tagline:** Beyond Detection. Towards Connected Care.
**Core pitch:** RESPONDA knows when not to trust its own AI.
**Type:** AI-assisted healthcare coordination platform (24-hour hackathon MVP, fictional demo data only)
**Place this file in the repo root. Every agent and contributor must read it before changing code.**

---

## 0. Non-negotiable principles

1. RESPONDA does not diagnose, prescribe, or decide urgency. Clinicians decide.
2. Emergency guidance is static and works with no login, no backend, no AI.
3. Rejected images NEVER reach inference (enforced server-side, not only in the UI).
4. Model outputs are called "model scores", never probabilities or diagnoses. Clinician-only.
5. AI scores can never lower a priority tier. A low score never reassures a patient.
6. Priority is rule-based, every case shows the reason for its tier, overrides need a written reason and are audited.
7. MindSpace is private by default and never affects respiratory priority.
8. No fabricated results. Seeded records are labelled "Demonstration data". Never claim a test passed unless it was executed.
9. If a feature cannot be done safely in time, use the manual-review fallback and document the limitation.

## 1. Scope (build in this order; never start a lower tier while a higher tier is incomplete)

**MUST:** responsive app + navigation, demo patient/clinician accounts, consent, symptom form, emergency override, X-ray upload, technical quality gate, real TorchXRayVision inference, clinician-only results, rule-based queue, case review + override, referrals + status updates, patient Health Journey, server-side role/ownership checks, deployment + demo.
**SHOULD:** mood check-in, MindSpace dashboard + trends, second-language emergency text (Hindi), audit view, accessibility polish.
**COULD:** Grad-CAM, PWA/offline symptom form, breathing activity, referral QR, more languages.
**POST-HACKATHON:** real registration, clinical validation, fine-tuning, hospital integration, regulatory review, Supabase (Auth, Postgres, private Storage, RLS).

## 2. Roles

- **Patient:** own dashboard, consent, symptoms, emergency guidance, upload, own status/referrals/journey, private MindSpace. Cannot see others' data or any AI scores.
- **Clinician:** assigned cases only: symptoms, original X-ray, quality results, model scores + limitations, notes, override with reason, referrals. Cannot see MindSpace unless the patient explicitly shares.
- **Admin:** config/demo/monitoring only. No default clinical access.

## 3. Tech stack (do not add Next.js, microservices, Redis, queues, Kubernetes)

- **Frontend:** React + Vite + TypeScript, Tailwind CSS, shadcn/ui, **Motion (`motion/react`)**, Lucide, Recharts, React Router, TanStack Query, React Hook Form + Zod.
- **Backend:** Python 3.11, FastAPI, Pydantic v2, SQLModel/SQLAlchemy, SQLite (hackathon), PyTorch (CPU build), TorchXRayVision, OpenCV (headless), NumPy, Pillow, pytest.
- **Auth:** seeded demo users, httpOnly secure-cookie sessions (or signed JWT in httpOnly cookie), server-side role checks, passwords hashed (argon2/bcrypt), secrets from env vars.
- **Storage:** private directory/volume, random UUID filenames, never served statically; images streamed only through an authorised endpoint.
- **Deploy:** one Docker container (CPU torch, weights pre-baked into the image). Verify memory, timeout, disk persistence. Keep a tested local backup.

## 4. Datasets (use the right data for the right job)

> The model is already trained. We do **not** train anything in 24 hours. Datasets are used for (a) demo/sample images, (b) tuning and testing the quality gate, (c) honest reporting of limits. **Verify each licence/terms on download. Never commit images from restricted datasets to a public repo. Do not claim clinical performance.**

| Purpose | Dataset | Notes |
|---|---|---|
| Model weights | TorchXRayVision `densenet121-res224-all` (auto-downloaded by library) | Trained by its authors on NIH ChestX-ray14, CheXpert, MIMIC-CXR, PadChest, RSNA Pneumonia, Google/NIH, OpenI. Adult-oriented. We do not retrain. |
| Demo X-rays (accepted path) | A small hand-picked set (5 to 10) from **NIH ChestX-ray14** (NIH Clinical Center, released for open research use) and/or **RSNA Pneumonia Detection** (Kaggle, check competition rules) and/or **NLM Montgomery/Shenzhen** (public NLM sets) | Keep ≤10 files in `backend/tests/fixtures/xrays/`, record source + licence in `docs/model_research.md`. Frontal (PA/AP) adult images. |
| Quality-gate negatives | Non-X-ray images: cat/dog/landscape/screenshot/document photos (e.g. small sample from Caltech-101 or your own photos, **not** medical) | Must be REJECTED or REVIEW_REQUIRED. |
| Quality-gate degradations | Programmatically degrade the demo X-rays: Gaussian blur, brightness shift, contrast squash, downscale, rotate 90°, crop | Used to tune thresholds. Thresholds live in `config` as "experimental", documented with measured values. |
| Pediatric edge case | Kaggle "Chest X-Ray Images (Pneumonia)" (Guangzhou paediatric) **only as a test of the under-18 manual-review rule**, never as evidence of performance | Model is adult-trained; under-18 cases always route to MANUAL REVIEW. Dataset has known label/split quirks; do not report accuracy from it. |
| Not used | CheXpert / MIMIC-CXR raw images | Require registration/data-use agreements; do not redistribute. TB/COVID detection is **not claimed**. |
| Symptoms, users, referrals, mood | **Synthetic fictional seed data** from `database/seed.py` | Label "Demonstration data". No real patient data anywhere. |
| MindSpace screening (optional) | PHQ-9 | Only if the exact instrument and terms are verified and a reviewed crisis pathway exists. Default: skip, ship mood check-in only. |

**Measured technical results for the pitch** (only what we actually run): model load time, inference latency per image, gate rejection rate on the negative set, gate behaviour on degraded set. Report as engineering checks, not clinical accuracy.

## 5. Patient journey

Sign in (demo) → consent → emergency questions first → (warning sign → emergency screen instantly) → symptom form → optional X-ray → quality gate → inference if ACCEPTED → clinician queue → review → optional referral → patient sees update in Health Journey.

### Symptom form
Age group (<18, 18–39, 40–64, 65+), cough Y/N, fever Y/N, chest discomfort Y/N, breathing difficulty (None/Mild/Severe), duration, optional history.

### Emergency warning signs (DRAFT, need clinician review)
Severe breathing difficulty; cannot speak full sentences; blue/grey lips or face; severe/persistent chest pain; confusion or difficulty waking; coughing up blood.
Behaviour: full-screen emergency view rendered client-side immediately, with verified local emergency number (India: **112**, configurable per country; verify), instruction to seek urgent care, calm design, no AI mention. Record the event server-side only if consent permits and the backend is reachable; failure to record must not block the screen.

## 6. Upload and quality gate

- Accept JPG/JPEG/PNG ≤10 MB. Decode with Pillow (do not trust extension), check MIME + magic bytes, reject corrupt files, random filename, strip EXIF, store privately, record size/format/timestamp.
- Engineering checks (not clinical): integrity, min resolution, channel characteristics, brightness extremes, low contrast, blur (variance of Laplacian), orientation confirmation by user.
- Statuses: **ACCEPTED** (proceed to inference), **REVIEW_REQUIRED** (kept for clinician, no patient-facing AI), **REJECTED** (no inference, plain-language reason, retry).
- Never describe a heuristic as proof that an image is a chest X-ray.
- `POST /images/{id}/analyse` must re-check `quality_status == ACCEPTED` server-side and return 409 otherwise.

## 7. AI pipeline

- Model: `torchxrayvision.models.DenseNet(weights="densenet121-res224-all")`, loaded once at startup, `eval()`, CPU, `torch.no_grad()`.
- Preprocessing per library docs: grayscale → `xrv.datasets.normalize(img, 255)` → single channel → `XRayCenterCrop()` + `XRayResizer(224)` → tensor `[1,1,224,224]`. Store a `preprocessing_version` string.
- Read pathology names from `model.pathologies` at runtime; skip empty labels; do not hardcode. Never claim labels the model lacks.
- Analysis states: `COMPLETED`, `REQUIRES_PROFESSIONAL_REVIEW`, `IMAGE_QUALITY_INSUFFICIENT`, `MODEL_UNAVAILABLE`, `FAILED`, `NOT_APPLICABLE`. Any failure → withhold scores, keep image, route to manual review.
- Optional robustness check (small perturbations, compare scores) described as "robustness check, not proof".
- Optional Grad-CAM (clinician only, labelled "approximate model-influence visualisation", shows which output, side-by-side with original).
- Persist model name/version, preprocessing version, scores, state.

## 8. Priority engine (rules, not AI)

1. **EMERGENCY**: any configured warning sign.
2. **PRIORITY REVIEW**: draft rules: mild breathing difficulty; cough ≥14 days; fever with age 65+.
3. **MANUAL REVIEW**: quality uncertain, analysis failed/unavailable, or age <18.
4. **ROUTINE**: no rule matched (does not mean healthy).

Highest tier wins; older first inside a tier; reason shown on every case; AI never lowers a tier; override requires reason + audit entry. Rules are DRAFT and in a single `priority_rules.py` with unit tests.

## 9. Clinician console

Dashboard (counts per tier, pending referrals, recent activity). Queue rows: case ref, patient display, age group, time, tier + reasons, image status, AI status, review status. Case detail: symptoms, emergency flags, original X-ray (authorised stream), quality checks, model name/version, clinician-only scores with limitations banner, optional Grad-CAM, notes, override, referral action, audit history. UI shows success only after backend confirms.

## 10. MindSpace (SHOULD tier)

Mood check-in (1–5 + emotion chips), optional private note, history, trend chart, verified support resources, breathing activity (COULD). Separate consent scope, `shared=false` default, clinicians cannot read unless explicitly shared. Wording is non-diagnostic. No real-time monitoring implied.

## 11. Connected care / Health Journey

Timeline of **recorded events only**: symptom check-in, X-ray upload, quality result, analysis status (patient-safe wording, no scores), clinician review, referral created, referral status change, mood check-in (only if patient's own view). Referral statuses: Submitted → Under review → Referred → Appointment scheduled → Completed → Closed. Each event stores referral id, status, author, timestamp, optional note. No inferred diagnoses or risks.

## 12. Database (UUID PKs, timestamps)

users, consents, cases, images, analyses, reviews, referrals, referral_events, wellness_entries, audit_logs: fields as in the original report (`RESPONDA.txt`). No image binaries in the DB.

## 13. API (`/api/v1`)

`GET /health` · `POST /auth/login` · `POST /auth/logout` · `GET /users/me` · `POST|GET /consents`, `PATCH /consents/{id}` · `POST|GET /cases`, `GET /cases/{id}` · `POST /cases/{id}/image` · `GET /images/{id}` · `POST /images/{id}/analyse` · `GET /doctor/queue` · `GET /doctor/cases/{id}` · `POST /cases/{id}/review` · `POST /cases/{id}/referrals` · `PATCH|GET /referrals/{id}` · `POST|GET /wellness`, `GET /wellness/history` · `GET /journey`.
Every protected route checks: authentication, role, ownership, clinician assignment, consent/sharing. Patient-facing schemas must not contain a score field at all (separate Pydantic response models per role).

## 14. Security checklist

Server-side authz everywhere; private images; upload validation; size limit; safe error messages; env secrets (`.env.example` committed, `.env` ignored); audit logs; consent revoke handling; separate wellness permission; rate-limit login/upload; CORS locked to the frontend origin; HTTPS in deployment.
**Mandatory tests (pytest):** patient A ≠ patient B; patient cannot get scores; unassigned clinician blocked; wellness private unless shared; revoked consent blocks access per documented policy; rejected image → analyse returns 409; image URL not publicly reachable.

## 15. Design system (professional, modern, easy to use)

**Feel:** premium international health-tech: calm, trustworthy, clean, information-rich for clinicians, gentle for patients. Light theme only.

**Tokens (define as CSS variables + Tailwind theme):**
- Background `#F6F8FB`, surface `#FFFFFF`, border `#E3E9F1`, soft blue-grey `#EAF0F7`
- Text primary `#0B1F3A` (deep navy), secondary `#51627A`, muted `#8696AB`
- Primary blue `#2563EB`, teal accent `#0FA3A3`, MindSpace lavender-teal tint `#E8F5F3` / `#7C9CF5`
- Status: emergency `#D92D20`, priority `#F79009`, manual review `#7A5AF8`, routine `#12B76A`, rejected `#B42318`
- Radius 16px cards, 12px inputs, 999px chips. Shadows: very soft, layered (`0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)`).
- Type: **Plus Jakarta Sans** (headings), **Inter** (body), **JetBrains Mono** (scores, IDs). Scale 12/14/16/20/24/32/44. Body ≥16px on mobile.
- 8px spacing grid. Min touch target 44px. WCAG AA contrast. Visible focus rings.

**Layout:** desktop left sidebar (collapsible) + top bar; mobile bottom tab bar. Patient nav: Overview, Respiratory Care, MindSpace, Health Journey, Referrals, Profile. Clinician nav: Overview, Case Queue, Reviews, Referrals, Activity. Persistent "Need urgent help?" link on every patient screen opening the static emergency view.

**Ease of use:** one primary action per screen; stepper with progress for the symptom flow (emergency questions → symptoms → X-ray → review & submit); plain-language copy (grade 8); inline validation; helpful empty states; confirmation screens with "what happens next"; large tap-friendly choice cards instead of dropdowns; autosave of the draft; a clearly visible "Demonstration data" ribbon.

**Animation (Motion library, restrained, purposeful, 150–400 ms, spring/ease-out):**
- Page transitions: fade + 8px rise via `AnimatePresence`.
- Staggered card/list entrance; animated number counters on clinician dashboard.
- Stepper progress bar glides; step content slides directionally.
- Upload: drag-over highlight, progress ring, then the quality gate checklist reveals each check one by one (tick animation) so judges SEE the gate working.
- Status chips animate on change; queue rows re-sort with `layout` animation.
- Health Journey: timeline line draws on scroll, nodes pop in sequentially.
- Referral stepper animates between states.
- MindSpace: slow, soft gradient background drift, breathing circle (4-4-6 inhale/hold/exhale), mood chips with gentle scale.
- Skeleton shimmer for loading. Toasts slide in.
- **Emergency screen: NO decorative animation.** Instant, high contrast, static.
- Respect `prefers-reduced-motion` globally via `MotionConfig reducedMotion="user"`.

**Avoid:** generic AI-template look, excessive gradients, card overload, dead buttons, hidden navigation, dark mode, emoji-as-icons, lorem ipsum.

**Landing page:** hero with tagline, 3-step "how it works", responsible-AI strip (Evidence gate · Uncertainty · Human oversight · Emergency independent of AI), role-based demo login buttons ("Try as Patient", "Try as Clinician"), disclaimer footer.

## 16. Structure (adapt as needed)

```
RESPONDA/
  PROJECT.md  README.md  Dockerfile  docker-compose.yml  .env.example
  frontend/src/{app,components,features/{respiratory,clinician,mindspace,referrals,health-journey},hooks,lib,types}
  backend/app/{api,core,models,schemas,services,ai,main.py}  backend/tests/
  database/{migrations,seed.py}
  docs/{architecture,database,api,model_research,security,testing,deployment,implementation_plan}.md
```

## 17. Phases (do not skip; checklist + verification at the end of each)

1. Inspect workspace, research/document model + datasets, docs, scaffolding, design system, landing page, `/health`.
2. DB, demo users, roles, consent, protected routes, permission tests.
3. Patient flow: dashboard, symptom form, emergency override, case creation, upload.
4. AI pipeline: quality gate, model integration, real inference, states, failures.
5. Clinician console: queue, detail, scores, notes, override, audit.
6. Referrals + Health Journey.
7. MindSpace.
8. Integration, security tests, mobile pass, deploy, demo prep, docs.

## 18. Acceptance / Definition of done

Patient completes a submission · emergency works without AI/backend · gate works · accepted image reaches the real model · scores correctly labelled and clinician-only · failures route to manual review · clinician reviews an authorised case · priority is rule-controlled · referral created and visible to patient · Journey shows recorded events · access-control tests pass **(actually run)** · works on mobile + desktop · deployed app tested · full demo runs without fabricated results.

## 19. Demo script

1. Emergency override (no AI). 2. Cat photo rejected, no scores, retry. 3. Real X-ray accepted, real inference, clinician-only scores + limitations. 4. Clinician review + referral → patient sees update in Journey. 5. MindSpace mood check-in, private.

## 20. Known limitations to state openly

Draft, unvalidated rules · adult-trained model, <18 → manual review · engineering (not clinical) quality checks · scores are not probabilities · no TB/COVID claims · fictional data only · not a medical device.

**Final principle:** RESPONDA does not try to prove AI can replace clinical judgement. It shows how responsible AI, evidence validation, human oversight and connected follow-up work together.
