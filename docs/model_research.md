# RESPONDA — Model Research & Documentation

> **Status:** Phase 1 research. Updated as implementation progresses.

---

## 1. Selected Model

**Model ID:** `densenet121-res224-all`  
**Library:** [TorchXRayVision](https://github.com/mlmed/torchxrayvision) by Joseph Paul Cohen et al.  
**Architecture:** DenseNet-121 (Huang et al., 2017)  
**Input resolution:** 224 × 224 pixels (single channel, grayscale)  
**Framework:** PyTorch (CPU build for hackathon)

---

## 2. Training Datasets

The `densenet121-res224-all` weights were trained by the TorchXRayVision authors (not by RESPONDA) on a combined multi-source dataset:

| Dataset | Institution | Access | Notes |
|---|---|---|---|
| NIH ChestX-ray14 | NIH Clinical Center | Open research use | 112,120 frontal X-rays, 14 findings |
| CheXpert | Stanford AIMI | Requires registration | 224,316 studies |
| MIMIC-CXR | MIT / PhysioNet | Requires credentialing | 227,827 studies |
| PadChest | Hospital Universitario de San Juan | Requires registration | 160,840 images |
| RSNA Pneumonia Detection | RSNA / Kaggle | Kaggle competition terms | 26,684 training images |
| Google / NIH Chest X-ray | Google Brain | Open research use | Subset of ChestX-ray14 with radiologist annotations |
| OpenI / Indiana University | NLM / Indiana | Open research use | 7,470 frontal X-rays |

**RESPONDA does not retrain this model.** We use it as-is with the library's default weights.

---

## 3. Pathology Labels (read from `model.pathologies` at runtime)

The following labels are read programmatically from the loaded model — they are **not hardcoded** in RESPONDA. This list is recorded here for documentation only; the authoritative list at runtime comes from the model object.

Expected output labels for `densenet121-res224-all` (confirmed from TorchXRayVision source):

```
Atelectasis, Consolidation, Infiltration, Pneumothorax, Edema,
Emphysema, Fibrosis, Effusion, Pneumonia, Pleural_Thickening,
Cardiomegaly, Nodule, Mass, Hernia, Lung Lesion, Fracture,
Lung Opacity, Enlarged Cardiomediastinum
```

> **Implementation note:** Empty-string labels in `model.pathologies` are skipped. Labels are displayed as returned by the model; RESPONDA never claims labels the model does not expose.

---

## 4. Preprocessing Pipeline

Per TorchXRayVision library documentation and source code:

1. Load image with Pillow, convert to grayscale (`L` mode).
2. Convert to NumPy float32 array.
3. Normalise to [−1024, 1024] range: `xrv.datasets.normalize(img, 255)`.
4. Apply `xrv.transforms.XRayCenterCrop()` — crops to square using the shorter dimension.
5. Apply `xrv.transforms.XRayResizer(224)` — resizes to 224 × 224.
6. Add batch + channel dimensions → tensor shape `[1, 1, 224, 224]`.
7. Run under `torch.no_grad()` with `model.eval()`.

**Preprocessing version string stored:** `torchxrayvision-v1-normalize255-centercrop-resize224`

---

## 5. Model Limitations (must be communicated to clinicians)

| Limitation | Detail |
|---|---|
| Adult-trained | All training datasets are predominantly adult patients. Paediatric (<18) cases must be routed to MANUAL REVIEW. |
| Multi-label, not exclusive | Each pathology score is independent; they do not sum to 1. |
| Scores ≠ probabilities | Output values are not calibrated probabilities. They must not be reported as "X% chance of disease". |
| Not clinically validated | Performance on clinical populations has not been validated by RESPONDA. |
| No TB / COVID-19 claims | These are not reliably supported by the `all` weights. RESPONDA makes no such claims. |
| Frontal views only | Model is trained on PA/AP frontal chest X-rays. Lateral, oblique or non-chest images will produce unreliable scores. |
| Population shift | Performance may vary significantly from training distributions. |
| Quality dependence | Low-quality images produce unreliable scores; the quality gate mitigates but does not eliminate this. |
| Label inconsistency | Different source datasets used different definitions for the same finding (e.g. "Infiltration"). |

---

## 6. Demo / Sample X-ray Sources & Licences

Permitted image sources for `backend/tests/fixtures/xrays/` (maximum 10 files):

| File | Source dataset | Institution | Licence / Terms | Notes |
|---|---|---|---|---|
| `00000001_000.png` | NIH ChestX-ray14 (via TorchXRayVision `tests/`) | NIH Clinical Center | Open research use — [NIH terms](https://nihcc.app.box.com/v/ChestXray-NIHCC) | Frontal adult chest X-ray, 182,547 bytes |
| `00027426_000.png` | NIH ChestX-ray14 (via TorchXRayVision `tests/`) | NIH Clinical Center | Open research use — [NIH terms](https://nihcc.app.box.com/v/ChestXray-NIHCC) | Frontal adult chest X-ray, 178,781 bytes |

**Images must NOT be committed if they are from CheXpert, MIMIC-CXR, PadChest or any dataset requiring a data-use agreement.**

> Every fixture image added must have a corresponding row in this table recording: filename, source dataset, case ID or accession if known, institution, licence, and date retrieved.

---

## 7. Quality-Gate Negatives (non-X-ray test images)

| Purpose | Source | Licence |
|---|---|---|
| Non-medical rejection test | Programmatically generated synthetic images (vivid RGB colour, solid dark, flat gray, low-res, Gaussian blur) | Generated — no licence needed |
| Non-medical rejection test | User-supplied photograph (not committed to repo) | N/A |

---

## 8. Measured Engineering Benchmarks

*(Measured from real executions — not fabricated)*

| Metric | Value | Notes |
|---|---|---|
| Model weights download & first load | ~57s | Initial fetch of weights from TorchXRayVision CDN |
| Model load time (CPU, cached weights) | 0.18s | Measured via `load_model()` on cached weights |
| Pathologies count | 18 | Confirmed from runtime `model.pathologies` |
| Inference latency (CPU, single image) | 56.9 ms | Average of 3 timed runs on 224×224 input |
| Quality gate rejection rate — negative set | 4/4 (100%) | Colour photo, low-res (100×100), near-black, flat blank |
| Quality gate on NIH fixture `00000001_000.png` | ACCEPTED | All 6 engineering checks passed |

---

## 6b. Extended Quality-Gate Evaluation Set (Git-Ignored, `scripts/fetch_fixtures.py`)

To avoid bloating git while testing quality-gate robustness across PNG/JPEG formats, AP/PA views, and multiple resolutions, `python scripts/fetch_fixtures.py` downloads 14 additional permitted images into git-ignored `backend/tests/fixtures/xrays_extended/` and generates 5 derived JPEG/resolution variants from `00000001_000.png`:

| File | Source Dataset | View | Licence / Terms |
|---|---|---|---|
| `xrv_16747_3_1.jpg`, `xrv_covid58_prior.jpg` | TorchXRayVision `tests/` (`mlmed/torchxrayvision`) | Frontal | Apache-2.0 / Open-access (`ieee8023`) |
| `pa_ARDSSevere.png` | `ieee8023/covid-chestxray-dataset` | PA | CC BY-SA |
| `pa_covid15.jpg`, `pa_covid7.jpg`, `pa_covid14.png` | `ieee8023/covid-chestxray-dataset` | PA | CC BY-NC-SA |
| `ap_jkms_a.jpg`, `ap_jkms_b.jpg`, `ap_jkms_c.jpg` | `ieee8023/covid-chestxray-dataset` | AP | CC BY-NC-SA |
| `ap_s0929_a.jpg`, `ap_s0929_b.jpg` | `ieee8023/covid-chestxray-dataset` | AP | CC BY-NC-ND |
| `ap_covid2.jpg`, `ap_covid12.jpg`, `ap_ards.jpg` | `ieee8023/covid-chestxray-dataset` | AP | CC BY-NC-SA |
| `nih1_q70.jpg`, `nih1_q85.jpg`, `nih1_q95.jpg`, `nih1_384px.png`, `nih1_768px.png` | Derived from NIH `00000001_000.png` | Frontal | NIH Open research use |

> **Experimental Thresholds Notice:** All quality-gate thresholds (`quality_config.py`, including `ResNetAE` MSE bounds `6500` / `15000`, `near_white_fraction <= 0.55`, and `max_sharp_text_laplacian <= 1200`) are **experimental engineering settings tuned on this small 21-image real set + 6 negative categories**, and are **not clinically validated**.

---

## 9. References

- Cohen, J.P. et al. "TorchXRayVision: A library of chest X-ray datasets and models." *MIDL 2022*. [arXiv:2111.00595](https://arxiv.org/abs/2111.00595)
- Wang, X. et al. "ChestX-ray8: Hospital-scale Chest X-ray Database and Benchmarks." *CVPR 2017*.
- Huang, G. et al. "Densely Connected Convolutional Networks." *CVPR 2017*.
- TorchXRayVision GitHub: https://github.com/mlmed/torchxrayvision
- NIH ChestX-ray14: https://nihcc.app.box.com/v/ChestXray-NIHCC

---

*Last updated: Phase 1 scaffold — 2026-11-28. Model pathologies list to be re-confirmed at first model load in Phase 4.*
