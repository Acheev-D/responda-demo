# RESPONDA — AI Limitations & Clinical Safety Disclaimers

1. **Not Clinically Validated:** RESPONDA is a demonstration and decision-support prototype. Neither the `densenet121-res224-all` checkpoint nor the experimental quality-gate thresholds have undergone prospective clinical validation or regulatory clearance (FDA/CE/CDSCO).
2. **Scores Are Not Probabilities:** Raw TorchXRayVision outputs are uncalibrated across populations and acquisition hardware (AP vs. PA, portable vs. stationary X-ray units) and must never be interpreted as diagnostic certainty.
3. **Demographic & Pediatric Gaps:** The underlying pretrained weights were trained predominantly on adult North American/European hospital cohorts. Pediatric patients (under 18) are automatically routed to `MANUAL_REVIEW` and model scores are withheld.
4. **Quality Gate Scope:** Engineering checks (blur, saturation, document background, autoencoder MSE) filter obvious non-X-rays and unreadable files, but **do not prove** that an image is a valid diagnostic chest radiograph.
5. **Emergency Path Independence:** Acute life-threatening symptoms are handled via a deterministic, zero-network client-side Emergency screen (`India 112`) before any upload or AI inference occurs.
