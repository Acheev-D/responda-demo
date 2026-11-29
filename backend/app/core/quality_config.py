"""RESPONDA Experimental Quality-Gate Configuration.

IMPORTANT (PROJECT.md §4 & §6):
These thresholds are EXPERIMENTAL engineering settings for technical image
validation (integrity, resolution, channel characteristics, brightness,
contrast, and blur). They are NOT clinically validated X-ray quality rules.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class QualityConfig:
    # Minimum dimensions (DenseNet-121 expects at least 224x224)
    min_width: int = 224
    min_height: int = 224

    # Colour / channel characteristics:
    # Chest X-rays are grayscale. High mean HSV saturation or large RGB channel
    # divergence indicates a colour photograph (e.g. cat, landscape, screenshot).
    max_mean_saturation: float = 28.0       # 0-255 scale; >28 -> REJECTED (clearly colour)
    review_mean_saturation: float = 15.0    # 15-28 -> REVIEW_REQUIRED

    # Brightness extremes (0-255 grayscale mean intensity)
    min_mean_brightness: float = 20.0       # Too dark / near-black -> REJECTED
    max_mean_brightness: float = 235.0      # Too bright / washed out -> REJECTED

    # Contrast (grayscale standard deviation)
    min_contrast_std: float = 14.0          # Flat/solid/blank image -> REJECTED
    review_contrast_std: float = 22.0       # Low contrast -> REVIEW_REQUIRED

    # Blur (variance of Laplacian on 512px-normalized grayscale)
    min_laplacian_var: float = 12.0         # Severe blur -> REJECTED
    review_laplacian_var: float = 25.0      # Mild blur -> REVIEW_REQUIRED

    # Document / scanned-page / synthetic text heuristics
    max_near_white_fraction: float = 0.55   # >55% pixels >215 -> REJECTED (document/scan)
    max_sharp_text_laplacian: float = 1200.0  # Extreme sharp edges -> REVIEW_REQUIRED

    # TorchXRayVision ResNetAE OOD reconstruction MSE thresholds (experimental)
    ood_mse_review: float = 6500.0          # >6500 -> REVIEW_REQUIRED
    ood_mse_reject: float = 15000.0         # >15000 -> REJECTED


quality_config = QualityConfig()
