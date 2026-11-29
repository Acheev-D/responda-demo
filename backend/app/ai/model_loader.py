"""RESPONDA Backend — model loader singleton.

The TorchXRayVision DenseNet-121 model is loaded ONCE at startup.
Pathology names are read from model.pathologies — never hardcoded.
"""

from __future__ import annotations

import logging
import os
import threading
from dataclasses import dataclass, field
from typing import List, Optional

logger = logging.getLogger(__name__)

PREPROCESSING_VERSION = "torchxrayvision-v1-normalize255-centercrop-resize224"
MODEL_WEIGHTS = "densenet121-res224-all"


@dataclass
class ModelState:
    loaded: bool = False
    model_name: str = MODEL_WEIGHTS
    preprocessing_version: str = PREPROCESSING_VERSION
    pathologies: List[str] = field(default_factory=list)
    load_error: Optional[str] = None
    _model: object = field(default=None, repr=False)
    _ood_model: object = field(default=None, repr=False)
    _ood_loaded: bool = False
    ood_load_error: Optional[str] = None
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)


_state = ModelState()


def get_model_state() -> ModelState:
    """Return the global model state (read-only view)."""
    return _state


def load_model() -> None:
    """Load the TorchXRayVision model.  Called once during app startup."""
    global _state
    with _state._lock:
        if _state.loaded:
            return
        try:
            import torchxrayvision as xrv  # type: ignore
            import torch

            logger.info("Loading TorchXRayVision model: %s", MODEL_WEIGHTS)
            model = xrv.models.DenseNet(weights=MODEL_WEIGHTS)
            model.eval()

            # Read pathologies from the model — never hardcode
            pathologies = [p for p in model.pathologies if p]  # skip empty strings

            _state._model = model
            _state.loaded = True
            _state.pathologies = pathologies
            _state.load_error = None
            logger.info(
                "Model loaded successfully. %d pathologies: %s",
                len(pathologies),
                pathologies,
            )

            # Also load ResNetAE OOD autoencoder if available (used by quality gate)
            try:
                ae = xrv.autoencoders.ResNetAE(weights="101-elastic")
                ae.eval()
                _state._ood_model = ae
                _state._ood_loaded = True
                logger.info("ResNetAE OOD autoencoder loaded successfully.")
            except Exception as ood_exc:  # noqa: BLE001
                _state._ood_loaded = False
                _state.ood_load_error = str(ood_exc)
                logger.warning("ResNetAE OOD autoencoder unavailable: %s", ood_exc)
        except ImportError as exc:
            _state.loaded = False
            _state._ood_loaded = False
            _state.load_error = f"AI libraries unavailable (lightweight mode): {exc}"
            _state.ood_load_error = _state.load_error
            logger.warning("AI libraries not installed; running in manual-review mode (%s).", exc)
        except Exception as exc:  # noqa: BLE001
            _state.loaded = False
            _state.load_error = str(exc)
            logger.error("Failed to load model: %s", exc)


def get_model():
    """Return the loaded model, or None if not loaded."""
    if _state.loaded and _state._model is not None:
        return _state._model
    return None


def get_ood_model():
    """Return the loaded ResNetAE OOD autoencoder, or None if not loaded."""
    if _state._ood_loaded and _state._ood_model is not None:
        return _state._ood_model
    return None
