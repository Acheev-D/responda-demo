# RESPONDA — Security Architecture & Controls

## 1. Authentication & Session Security
- **HttpOnly Cookies:** Session JWTs (`HS256`) are issued strictly in `HttpOnly` cookies (`SameSite=None; Secure` in production HTTPS; `SameSite=Lax` in local development).
- **Zero JavaScript Token Access:** Tokens are never returned in login/registration JSON bodies and never stored in `localStorage` or `sessionStorage`.
- **CSRF Protection:** Cookie-authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require a matching `X-CSRF-Token` header validated via `hmac.compare_digest` against the `csrf_token` cookie.
- **Password Hashing & Rate Limiting:** Passwords are hashed with Argon2/bcrypt (`passlib`). Login and registration endpoints enforce sliding-window IP rate limiting (`429 Too Many Requests`).

## 2. Authorization & Object-Level Access Control
- **Strict Clinician Assignment:** Clinicians cannot view case details, stream medical images, trigger AI analysis, submit reviews, or create referrals for unassigned cases (`assigned_clinician_id = None`) or cases assigned to another clinician (`403 Forbidden`). Clinicians must explicitly claim a case via `POST /api/v1/doctor/cases/{id}/assign`.
- **Cross-Patient Isolation:** Patients can only access their own cases, images, referrals, consents, and MindSpace wellness entries.
- **Schema Isolation:** `PatientCaseResponse` and `GET /api/v1/journey` strictly omit all AI model scores and internal telemetry.
- **Private Storage:** Uploaded images are stored with random UUID filenames in `./uploads` (never mounted as static files) and streamed only after server-side role, ownership/assignment, and consent verification.

## 3. Tamper-Evident Audit Logging
- Security and clinical events (`USER_REGISTERED`, `USER_LOGIN`, `USER_LOGIN_FAILED`, `USER_LOGOUT`, `CASE_CREATED`, `CASE_ASSIGNED`, `CASE_ACCESSED`, `IMAGE_UPLOADED`, `IMAGE_ACCESSED`, `AI_ANALYSIS_TRIGGERED`, `CASE_REVIEW`, `PRIORITY_OVERRIDE`, `REFERRAL_CREATED`, `CONSENT_UPDATED`) are recorded via `backend/app/services/audit_service.py`.
- Sensitive keys (`password`, `token`, `secret`, `csrf_token`) are automatically redacted.
- Each entry stores a SHA-256 hash chain link (`prev_hash` + `integrity_sha256`) verifiable via `verify_audit_chain()`.
