# RESPONDA — Live Website Walkthrough & Visual Capture Report

**Inspection Target:** `http://localhost:7860` (Single-Origin Production Build served by FastAPI)  
**Browser Engine:** Headless Chromium via Python Playwright  
**Viewports Tested:** Desktop (`1280×800`) and Mobile (`360×800`)  
**Health Check Verified:** `GET /api/v1/health` $\rightarrow$ `status: "ok"`, `model_loaded: true` (`densenet121-res224-all`, 18 pathologies), `ood_detector_loaded: true` (`ResNetAE`)

---

## 1. Executive Summary

A full end-to-end automated browser walkthrough was executed across **17 routes and interactive states** covering the public experience, patient portal, and clinician console.

* **Total Routes & States Captured:** 17
* **Runtime JavaScript Page Errors:** `0`
* **Broken Images (`naturalWidth === 0`):** `0` across all 17 captures
* **Horizontal Overflow (`scrollWidth > innerWidth`):** `false` on all 17 captures (including `360px` mobile)
* **Unexpected Failed Network Requests (`>= 400`):** `0` (only expected unauthenticated `GET /api/v1/auth/users/me` `401` prior to sign-in)
* **Visual Defect Found & Fixed During Inspection:** Initial `whileInView` animations on `LandingPage.tsx` (`01`–`06` scenes) and `AboutPage.tsx` (hackathon timeline) started at `opacity: 0`, leaving un-scrolled full-page captures blank until scrolled. Fixed by setting `initial={{ opacity: 0.95 }}` and `viewport={{ once: true, amount: 0.05 }}`, rebuilt (`vite build`), and re-verified with full-page screenshots.

---

## 2. Route-by-Route Capture & Verification Matrix

| # | Route / State | URL | Viewport | Overflow X | Broken Imgs | Primary Heading (`h1`) Observed | Screenshot File |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| 1 | Landing Page | `/` | `1280×800` | `false` | `0` | *Every Breath Deserves to Be Understood.* | `01_landing_desktop.png` |
| 2 | Landing Story Map (Validation) | `/` | `1280×800` | `false` | `0` | *Every Breath Deserves to Be Understood.* | `02_landing_storymap.png` |
| 3 | Landing Page (Mobile) | `/` | `360×800` | `false` | `0` | *Every Breath Deserves to Be Understood.* | `03_landing_mobile_360.png` |
| 4 | About RESPONDA | `/about` | `1280×800` | `false` | `0` | *From a breath to a better-informed decision.* | `04_about_page.png` |
| 5 | Emergency Guidance | `/emergency` | `1280×800` | `false` | `0` | *Please seek emergency medical care immediately* | `05_emergency_page.png` |
| 6 | Patient Overview | `/patient/overview` | `1280×800` | `false` | `0` | *Welcome back, Demo Patient One (Adult, 34)* | `06_patient_overview.png` |
| 7 | Patient Respiratory Check-in | `/patient/respiratory` | `1280×800` | `false` | `0` | *(4-step safety & symptom stepper)* | `07_patient_respiratory.png` |
| 8 | Patient Health Journey | `/patient/journey` | `1280×800` | `false` | `0` | *Your Health Journey* | `08_patient_journey.png` |
| 9 | Patient MindSpace | `/patient/mindspace` | `1280×800` | `false` | `0` | *MindSpace* | `09_patient_mindspace.png` |
| 10 | Patient Referrals | `/patient/referrals` | `1280×800` | `false` | `0` | *Your Referrals* | `10_patient_referrals.png` |
| 11 | Patient Profile & Consent | `/patient/profile` | `1280×800` | `false` | `0` | *Profile & Consent* | `11_patient_profile.png` |
| 12 | Clinician Overview | `/doctor/overview` | `1280×800` | `false` | `0` | *Dr. Sarah Chen, MD (Pulmonologist)* | `12_clinician_overview.png` |
| 13 | Clinician Case Queue | `/doctor/queue` | `1280×800` | `false` | `0` | *Clinical Case Queue* | `13_clinician_queue.png` |
| 14 | Clinician Case Detail | `/doctor/cases/{id}` | `1280×800` | `false` | `0` | *Case #683FE969* | `14_clinician_case_detail.png` |
| 15 | Clinician Reviews | `/doctor/reviews` | `1280×800` | `false` | `0` | *Clinical Reviews* | `15_clinician_reviews.png` |
| 16 | Clinician Referrals | `/doctor/referrals` | `1280×800` | `false` | `0` | *Managed Referrals* | `16_clinician_referrals.png` |
| 17 | Clinician Activity Audit | `/doctor/activity` | `1280×800` | `false` | `0` | *Clinician Activity & Audit Feed* | `17_clinician_activity.png` |

---

## 3. Detailed Visual & Functional Inspection Notes

### 3.1 Public Experience (`/`, `/about`, `/emergency`)
* **Header & Navigation:** Sticky Warm Ivory header (`#FFF4E9`) displays the continuous animated Coral-Violet-Blue light ribbon, RESPONDA logo, `Home`, `Our Story`, `How It Works`, `Technology`, `About Us`, `Login`, `Emergency (112)`, and `Get Started`.
* **Hero & AI Artwork:** `hero-lungs-3d.jpg` and `airflow-ribbon-bg.jpg` loaded cleanly with interactive hotspot pills (**Human Breath**, **8-Point Gate**, **DenseNet-121**), mouse-parallax tracking, and breathing animation.
* **Scroll-Driven 6-Scene Story & Interactive Story Map:** All 6 asymmetric scenes (`01`–`06`) render with stage-specific Coral/Peach, Air Blue, Iris Violet, and Ink Plum emphasis. Selecting **Image validation** in the Story Map activates `xray-scan-scene.jpg` with the animated vertical optical scan beam.
* **Team & Footer Credits:** Both **Umang Patel** and **Acheev** are displayed with **VIT Bhopal University** and **24-Hour Hackathon** branding in both the Team section and Ink Plum (`#25213F`) footer.
* **Emergency Route (`/emergency`):** Renders immediately with zero decorative animation and India `112` guidance.

### 3.2 Patient Portal (`/patient/*`)
* **HttpOnly Cookie Session:** Clicking **Demo Patient Portal** authenticated via `POST /api/v1/auth/login`, issued HttpOnly + CSRF cookies, and navigated to `/patient/overview` without storing any JWT in `localStorage`.
* **Continuous 6-Stage Journey:** `<JourneyStoryBar />` is active across Patient Overview, Symptom Stepper, and Health Journey.
* **Zero-Scores Isolation:** Patient case history (`14` submitted cases on demo account) and Health Journey show plain-language statuses and timestamps with zero AI model probabilities.

### 3.3 Clinician Console (`/doctor/*`)
* **Real KPIs & Queue Sorting:** Clinician Overview displays live counts (`Total Assigned: 2`, `Manual Review: 2`, `Routine: 1`, `Pending Referrals: 2`).
* **Explicit Case Claiming & Audit Logging:** Opening Case `#683FE969` (pediatric `Under 18` case) from the queue displays the split review layout, **Model Limitations & Uncertainty Notice**, `NOT_APPLICABLE` AI status (pediatric safeguard), and real-time `CASE_ASSIGNED` / `CASE_ACCESSED` audit entries.

---

## 4. Artifact Locations
All 17 full-page PNG screenshots and raw JSON telemetry (`capture_summary.json`) are saved in:
`C:\Users\user\.gemini\antigravity\brain\7479508b-6c74-4b93-a9ba-f3b8688a1a39\screenshots\`
