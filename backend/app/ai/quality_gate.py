"""RESPONDA Technical Image Quality Gate.

Engineering checks only (PROJECT.md §6):
- File integrity (Pillow decode)
- Minimum resolution (>= 224x224)
- Colour / channel characteristics (detect clearly colourful non-X-ray photos)
- Brightness extremes (too dark / too bright)
- Low contrast (flat / solid images)
- Blur (variance of Laplacian via OpenCV)

NEVER describes a heuristic as proof that an image is a chest X-ray.
Statuses: ACCEPTED, REVIEW_REQUIRED, REJECTED.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List

import cv2
import numpy as np
from PIL import Image as PILImage

from app.core.quality_config import quality_config
from app.models.entities import QualityStatus

logger = logging.getLogger(__name__)


@dataclass
class QualityCheckItem:
    name: str
    passed: bool
    status: str  # "PASS", "WARN", "FAIL"
    detail: str


@dataclass
class QualityGateResult:
    status: QualityStatus
    ood_status: str = "NOT_RUN"  # PASSED | WARN | FAILED | UNAVAILABLE | ERROR | NOT_RUN
    reasons: List[str] = field(default_factory=list)
    checks: List[Dict[str, Any]] = field(default_factory=list)
    metrics: Dict[str, float] = field(default_factory=dict)


def evaluate_image_quality(image_path: str) -> QualityGateResult:
    """
    Run technical engineering quality checks on a saved image file.
    Returns ACCEPTED, REVIEW_REQUIRED, or REJECTED with plain-language reasons.
    """
    checks: List[QualityCheckItem] = []
    reasons: List[str] = []
    metrics: Dict[str, float] = {}

    has_fail = False
    has_warn = False

    # 1. Integrity check
    try:
        with PILImage.open(image_path) as pil_img:
            pil_img.load()
            rgb_img = pil_img.convert("RGB")
            width, height = rgb_img.size
            np_rgb = np.array(rgb_img)
        checks.append(
            QualityCheckItem(
                name="File integrity",
                passed=True,
                status="PASS",
                detail="Image decoded cleanly.",
            )
        )
    except Exception as exc:  # noqa: BLE001
        checks.append(
            QualityCheckItem(
                name="File integrity",
                passed=False,
                status="FAIL",
                detail=f"Could not decode image: {exc}",
            )
        )
        return QualityGateResult(
            status=QualityStatus.REJECTED,
            reasons=["Image file could not be decoded cleanly."],
            checks=[c.__dict__ for c in checks],
            metrics=metrics,
        )

    metrics["width"] = float(width)
    metrics["height"] = float(height)

    # 2. Resolution check
    if width < quality_config.min_width or height < quality_config.min_height:
        has_fail = True
        msg = (
            f"Resolution {width}x{height} is below the minimum "
            f"{quality_config.min_width}x{quality_config.min_height} pixels."
        )
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Resolution", passed=False, status="FAIL", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Resolution",
                passed=True,
                status="PASS",
                detail=f"{width}x{height} px meets minimum size.",
            )
        )

    # 3. Colour / channel characteristics check (HSV saturation)
    hsv = cv2.cvtColor(np_rgb, cv2.COLOR_RGB2HSV)
    mean_sat = float(np.mean(hsv[:, :, 1]))
    metrics["mean_saturation"] = round(mean_sat, 2)

    if mean_sat > quality_config.max_mean_saturation:
        has_fail = True
        msg = (
            "Image contains high colour saturation (typical of a colour photograph "
            "rather than a grayscale radiograph)."
        )
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Grayscale characteristics", passed=False, status="FAIL", detail=msg))
    elif mean_sat > quality_config.review_mean_saturation:
        has_warn = True
        msg = "Slight colour cast detected; flagged for clinician visual check."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Grayscale characteristics", passed=True, status="WARN", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Grayscale characteristics",
                passed=True,
                status="PASS",
                detail="Low colour saturation consistent with monochrome imaging.",
            )
        )

    # Convert to grayscale for brightness, contrast, blur checks
    gray = cv2.cvtColor(np_rgb, cv2.COLOR_RGB2GRAY)

    # 4. Brightness extremes check
    mean_brightness = float(np.mean(gray))
    metrics["mean_brightness"] = round(mean_brightness, 2)

    if mean_brightness < quality_config.min_mean_brightness:
        has_fail = True
        msg = "Image is too dark for reliable technical inspection."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Brightness", passed=False, status="FAIL", detail=msg))
    elif mean_brightness > quality_config.max_mean_brightness:
        has_fail = True
        msg = "Image is overexposed / too bright for reliable technical inspection."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Brightness", passed=False, status="FAIL", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Brightness",
                passed=True,
                status="PASS",
                detail=f"Mean intensity ({mean_brightness:.0f}/255) within acceptable range.",
            )
        )

    # 5. Contrast check (standard deviation)
    contrast_std = float(np.std(gray))
    metrics["contrast_std"] = round(contrast_std, 2)

    if contrast_std < quality_config.min_contrast_std:
        has_fail = True
        msg = "Image has extremely low contrast (flat or blank appearance)."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Contrast", passed=False, status="FAIL", detail=msg))
    elif contrast_std < quality_config.review_contrast_std:
        has_warn = True
        msg = "Contrast is lower than usual; flagged for clinician review."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Contrast", passed=True, status="WARN", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Contrast",
                passed=True,
                status="PASS",
                detail=f"Dynamic range (std {contrast_std:.1f}) is adequate.",
            )
        )

    # 6. Blur check (Variance of Laplacian on 512px-normalized width for scale invariance)
    scale = 512.0 / max(width, height)
    if scale < 1.0:
        resized_gray = cv2.resize(gray, (max(1, int(width * scale)), max(1, int(height * scale))))
    else:
        resized_gray = gray
    lap_var = float(cv2.Laplacian(resized_gray, cv2.CV_64F).var())
    metrics["laplacian_variance"] = round(lap_var, 2)

    if lap_var < quality_config.min_laplacian_var:
        has_fail = True
        msg = "Image appears excessively blurry; please upload a clearer image."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Sharpness / Blur", passed=False, status="FAIL", detail=msg))
    elif lap_var < quality_config.review_laplacian_var:
        has_warn = True
        msg = "Possible mild blur detected; flagged for clinician visual review."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Sharpness / Blur", passed=True, status="WARN", detail=msg))
    elif lap_var > quality_config.max_sharp_text_laplacian:
        has_warn = True
        msg = "Unusually high edge sharpness (typical of text, graphics, or non-radiograph photos); flagged for review."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Sharpness / Blur", passed=True, status="WARN", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Sharpness / Blur",
                passed=True,
                status="PASS",
                detail=f"Edge sharpness (Laplacian var {lap_var:.1f}) is acceptable.",
            )
        )

    # 7. Document / scanned-page background check (near-white pixel fraction)
    near_white_frac = float(np.mean(gray > 215))
    metrics["near_white_fraction"] = round(near_white_frac, 3)
    if near_white_frac > quality_config.max_near_white_fraction:
        has_fail = True
        msg = (
            f"Image has {near_white_frac * 100:.0f}% near-white background "
            "(typical of a document screenshot or scanned text page rather than a chest X-ray)."
        )
        reasons.append(msg)
        checks.append(QualityCheckItem(name="Document / Background Check", passed=False, status="FAIL", detail=msg))
    else:
        checks.append(
            QualityCheckItem(
                name="Document / Background Check",
                passed=True,
                status="PASS",
                detail=f"Near-white background fraction ({near_white_frac * 100:.0f}%) within radiograph range.",
            )
        )

    # 8. TorchXRayVision ResNetAE Out-of-Distribution (OOD) check — NEVER fail open
    from app.ai.model_loader import get_ood_model
    ood_model = get_ood_model()
    ood_status = "NOT_RUN"
    if has_fail:
        ood_status = "NOT_RUN"
    elif ood_model is None:
        has_warn = True
        ood_status = "UNAVAILABLE"
        msg = "OOD structure detector is unavailable; routed for clinician manual review."
        reasons.append(msg)
        checks.append(QualityCheckItem(name="OOD Structure Check", passed=False, status="WARN", detail=msg))
        logger.warning("Quality gate OOD check skipped: ResNetAE model unavailable -> REVIEW_REQUIRED.")
    else:
        try:
            import torch
            import torchxrayvision as xrv

            x = xrv.datasets.normalize(gray, 255)[None, ...]
            x = xrv.datasets.XRayCenterCrop()(x)
            x = xrv.datasets.XRayResizer(224)(x)
            ten = torch.from_numpy(x).unsqueeze(0).float()
            with torch.no_grad():
                recon = ood_model(ten)["out"]
                ood_mse = float(torch.mean((ten - recon) ** 2).item())
            metrics["ood_reconstruction_mse"] = round(ood_mse, 1)

            if ood_mse > quality_config.ood_mse_reject:
                has_fail = True
                ood_status = "FAILED"
                msg = (
                    "Image structure differs strongly from chest radiograph training distribution "
                    "(OOD reconstruction check)."
                )
                reasons.append(msg)
                checks.append(QualityCheckItem(name="OOD Structure Check", passed=False, status="FAIL", detail=msg))
            elif ood_mse > quality_config.ood_mse_review:
                has_warn = True
                ood_status = "WARN"
                msg = (
                    "Unusual image structure detected by OOD check; routed for clinician visual review "
                    "(does not prove or disprove X-ray identity)."
                )
                reasons.append(msg)
                checks.append(QualityCheckItem(name="OOD Structure Check", passed=True, status="WARN", detail=msg))
            else:
                ood_status = "PASSED"
                checks.append(
                    QualityCheckItem(
                        name="OOD Structure Check",
                        passed=True,
                        status="PASS",
                        detail=f"Within autoencoder reconstruction range (MSE {ood_mse:.0f}; not proof of X-ray identity).",
                    )
                )
        except Exception as exc:  # noqa: BLE001
            has_warn = True
            ood_status = "ERROR"
            msg = "OOD structure check could not complete due to an internal error; routed for manual review."
            reasons.append(msg)
            checks.append(QualityCheckItem(name="OOD Structure Check", passed=False, status="WARN", detail=msg))
            logger.exception("OOD structure check failed with error: %s", exc)

    # Final status decision
    if has_fail:
        final_status = QualityStatus.REJECTED
    elif has_warn:
        final_status = QualityStatus.REVIEW_REQUIRED
    else:
        final_status = QualityStatus.ACCEPTED
        reasons.append("All technical engineering quality checks passed.")

    return QualityGateResult(
        status=final_status,
        ood_status=ood_status,
        reasons=reasons,
        checks=[c.__dict__ for c in checks],
        metrics=metrics,
    )
