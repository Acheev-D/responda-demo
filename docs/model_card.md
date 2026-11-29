# RESPONDA — Model Card

## 1. Model Overview
- **Primary Classifier:** `TorchXRayVision` `DenseNet-121` (`weights="densenet121-res224-all"`)
- **Out-of-Distribution (OOD) Detector:** `TorchXRayVision` `ResNetAE` (`weights="101-elastic"`)
- **Execution Mode:** CPU-only PyTorch (`eval()`, `torch.no_grad()`)
- **Preprocessing Version:** `torchxrayvision-v1-normalize255-centercrop-resize224`

## 2. Intended Use
- **Intended Users:** Qualified clinicians reviewing respiratory cases in a decision-support workflow.
- **Intended Purpose:** Surface uncalibrated pathology pattern indicators alongside symptom-driven priority triage and technical image quality status.
- **Out-of-Scope / Prohibited Use:**
  - Autonomous diagnosis or screening without clinician review.
  - Pediatric (<18 years) automated scoring (automatically withheld and routed to `MANUAL_REVIEW`).
  - Direct display of raw model scores to patients.

## 3. Outputs & Interpretation
- Outputs 18 scalar scores corresponding to `model.pathologies` (read dynamically at runtime, never hardcoded).
- Scores are **uncalibrated relative outputs**, NOT calibrated disease probabilities and NOT confirmed diagnoses.
- Priority tiers (`EMERGENCY`, `PRIORITY_REVIEW`, `MANUAL_REVIEW`, `ROUTINE`) are computed exclusively by deterministic clinical rules (`backend/app/services/priority_rules.py`). AI scores **cannot lower a priority tier**.

## 4. Fail-Closed Safety Architecture
- Technical quality gate (`backend/app/ai/quality_gate.py`) evaluates file integrity, resolution ($\ge 224\times 224$), HSV saturation, brightness, contrast, Laplacian sharpness, near-white document fraction, and `ResNetAE` reconstruction MSE.
- If `ResNetAE` is unavailable or errors at runtime, the gate **never fails open** (`REVIEW_REQUIRED`).
- Rejected images return `HTTP 409 Conflict` on `POST /api/v1/images/{id}/analyse`.
