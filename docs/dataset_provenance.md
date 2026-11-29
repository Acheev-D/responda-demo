# RESPONDA — Dataset Provenance & Governance

> **Important:** RESPONDA does **not** use uploaded patient images or live application database records for model training. All model weights are pretrained public research checkpoints, and local test fixtures are strictly separated from runtime user data.

---

## 1. Evaluated Public Research Datasets

| Dataset | Source | Access & Licensing | Role in RESPONDA |
| :--- | :--- | :--- | :--- |
| **NIH ChestX-ray14** | [nihcc.app.box.com/v/ChestXray-NIHCC](https://nihcc.app.box.com/v/ChestXray-NIHCC) | Public domain / NIH Clinical Center research use | Pretraining source inside `densenet121-res224-all`; 2 small sample PNGs committed in `backend/tests/fixtures/xrays/` for automated quality-gate verification |
| **RSNA Pneumonia Detection Challenge** | [kaggle.com/c/rsna-pneumonia-detection-challenge](https://www.kaggle.com/c/rsna-pneumonia-detection-challenge) | Kaggle / RSNA competition terms (research/non-commercial) | Included in `densenet121-res224-all` multi-dataset ensemble; optional extended fixture download via `scripts/fetch_fixtures.py` |
| **Stanford CheXpert** | [aimi.stanford.edu/datasets/chexpert-chest-x-rays](https://aimi.stanford.edu/datasets/chexpert-chest-x-rays) | Stanford Research Use Agreement (requires manual registration) | Pretraining source inside `densenet121-res224-all`; NOT redistributed in this repository |
| **MIMIC-CXR v2.0.0** | [physionet.org/content/mimic-cxr/2.0.0/](https://physionet.org/content/mimic-cxr/2.0.0/) | PhysioNet Credentialed Health Data License (requires CITI training + DUA) | Pretraining source inside `densenet121-res224-all`; NOT downloaded or redistributed here |

---

## 2. Patient-Level Splitting & Leakage Prevention

- **Zero Patient Leakage:** In any evaluation or fixture suite, images are grouped strictly by `Patient ID` (e.g., `00000001_000.png` and `00027426_000.png` represent distinct patients).
- **No Runtime Training:** RESPONDA performs inference only (`model.eval()` with `torch.no_grad()`). Patient uploads in `./uploads` are private clinical coordination artifacts and never feed back into model weights.
- **Label Harmonization:** Different datasets use incompatible label schemas (e.g., CheXpert encodes uncertain labels `-1`, whereas NIH ChestX-ray14 uses NLP-mined binary labels). RESPONDA does not conflate raw dataset labels as clinically equivalent and reads pathology names directly from `model.pathologies` at runtime.

---

## 3. Authorized Dataset Placement & Reproducibility

1. Two small NIH sample radiographs (`00000001_000.png`, `00027426_000.png`) are stored in `backend/tests/fixtures/xrays/` for CI/CD and local pytest execution.
2. Additional evaluation radiographs (NIH / RSNA / NLM Montgomery) can be placed in the git-ignored `backend/tests/fixtures/xrays/extended/` directory using `python scripts/fetch_fixtures.py`.
3. For credentialed datasets (**MIMIC-CXR**, **CheXpert**), operators must accept the upstream license agreements directly on PhysioNet/Stanford AIMI; RESPONDA never bypasses credential gates.
