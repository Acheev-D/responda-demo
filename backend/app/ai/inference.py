"""RESPONDA Real TorchXRayVision Inference Pipeline.

Follows PROJECT.md §7:
- Preprocessing: grayscale -> xrv.datasets.normalize(img, 255) -> single channel ->
  XRayCenterCrop() -> XRayResizer(224) -> tensor [1, 1, 224, 224].
- Inference under torch.no_grad() with model.eval().
- Read pathology names from model.pathologies at runtime; skip empty labels.
- Handle all 6 AnalysisState outcomes cleanly; any failure routes to manual review.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from typing import Any, Dict, Optional

import numpy as np
from PIL import Image as PILImage

from app.ai.model_loader import PREPROCESSING_VERSION, get_model, get_model_state
from app.models.entities import AnalysisState

logger = logging.getLogger(__name__)


@dataclass
class InferenceResult:
    analysis_state: AnalysisState
    scores: Dict[str, float] = field(default_factory=dict)
    model_name: str = "densenet121-res224-all"
    model_version: str = "unavailable"
    preprocessing_version: str = PREPROCESSING_VERSION
    latency_ms: float = 0.0
    error_message: Optional[str] = None


def preprocess_xray(image_path: str) -> Any:
    """
    Preprocess an image for TorchXRayVision DenseNet-121:
    grayscale -> normalize(255) -> [1, H, W] -> XRayCenterCrop -> XRayResizer(224) -> [1, 1, 224, 224].
    """
    import torch
    import torchxrayvision as xrv

    with PILImage.open(image_path) as pil_img:
        gray_img = pil_img.convert("L")
        img_np = np.array(gray_img, dtype=np.float32)

    # TorchXRayVision expects [1, H, W] scaled with normalize(img, 255) -> [-1024, 1024]
    img_norm = xrv.datasets.normalize(img_np, 255)
    img_chw = img_norm[None, :, :]  # [1, H, W]

    crop = xrv.datasets.XRayCenterCrop()
    resizer = xrv.datasets.XRayResizer(224)

    img_cropped = crop(img_chw)
    img_resized = resizer(img_cropped)

    # Add batch dimension -> [1, 1, 224, 224]
    tensor = torch.from_numpy(img_resized).unsqueeze(0).float()
    return tensor


def run_xray_inference(image_path: str, is_pediatric: bool = False) -> InferenceResult:
    """
    Run real TorchXRayVision DenseNet-121 inference on an ACCEPTED image.
    """
    state = get_model_state()
    model = get_model()

    if model is None or not state.loaded:
        logger.warning("Model unavailable during inference request.")
        return InferenceResult(
            analysis_state=AnalysisState.MODEL_UNAVAILABLE,
            model_name=state.model_name,
            model_version="unavailable",
            preprocessing_version=state.preprocessing_version,
            error_message=state.load_error or "Model is not loaded.",
        )

    if is_pediatric:
        # Adult-trained model; pediatric cases route to manual review without relying on AI
        return InferenceResult(
            analysis_state=AnalysisState.REQUIRES_PROFESSIONAL_REVIEW,
            model_name=state.model_name,
            model_version="unavailable",
            preprocessing_version=state.preprocessing_version,
            error_message="Patient is under 18; adult-trained model output withheld for manual review.",
        )

    t0 = time.perf_counter()
    try:
        import torch
        import torchxrayvision as xrv

        input_tensor = preprocess_xray(image_path)
        with torch.no_grad():
            outputs = model(input_tensor)

        raw_scores = outputs[0].detach().cpu().numpy()
        scores: Dict[str, float] = {}
        for idx, pathology in enumerate(model.pathologies):
            if pathology:  # skip empty labels
                scores[str(pathology)] = round(float(raw_scores[idx]), 4)

        latency_ms = (time.perf_counter() - t0) * 1000.0
        logger.info("Inference completed in %.1f ms (%d pathologies).", latency_ms, len(scores))

        return InferenceResult(
            analysis_state=AnalysisState.COMPLETED,
            scores=scores,
            model_name=state.model_name,
            model_version=getattr(xrv, "__version__", "unknown"),
            preprocessing_version=state.preprocessing_version,
            latency_ms=round(latency_ms, 2),
        )
    except ImportError as exc:
        latency_ms = (time.perf_counter() - t0) * 1000.0
        logger.warning("AI libraries unavailable during inference: %s", exc)
        return InferenceResult(
            analysis_state=AnalysisState.MODEL_UNAVAILABLE,
            model_name=state.model_name,
            model_version="unavailable",
            preprocessing_version=state.preprocessing_version,
            latency_ms=round(latency_ms, 2),
            error_message=f"AI libraries unavailable: {exc}",
        )
    except Exception as exc:  # noqa: BLE001
        latency_ms = (time.perf_counter() - t0) * 1000.0
        logger.error("Inference failed: %s", exc)
        return InferenceResult(
            analysis_state=AnalysisState.FAILED,
            model_name=state.model_name,
            preprocessing_version=state.preprocessing_version,
            latency_ms=round(latency_ms, 2),
            error_message=str(exc),
        )
