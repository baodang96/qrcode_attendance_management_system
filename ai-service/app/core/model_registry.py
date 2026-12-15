"""Centralized Model Registry: loads trained .joblib bundles and evaluation reports once on startup."""

from __future__ import annotations

import json
import logging
from typing import Any

import joblib
import shap

from app.core.config import MODELS_DIR, REPORTS_DIR

logger = logging.getLogger("ai-service.registry")


class ModelRegistry:
    def __init__(self) -> None:
        self.risk_bundle: dict[str, Any] | None = None
        self.risk_explainer: shap.TreeExplainer | None = None
        self.fraud_bundle: dict[str, Any] | None = None
        self.risk_metrics: dict[str, Any] | None = None
        self.fraud_metrics: dict[str, Any] | None = None
        self.loaded: bool = False

    def load_all(self) -> None:
        risk_path = MODELS_DIR / "risk_model.joblib"
        fraud_path = MODELS_DIR / "fraud_model.joblib"

        if not risk_path.exists() or not fraud_path.exists():
            raise FileNotFoundError(
                f"Trained model artifacts not found in {MODELS_DIR}. Run `python -m training.run_all` first."
            )

        self.risk_bundle = joblib.load(risk_path)
        self.risk_explainer = shap.TreeExplainer(self.risk_bundle["explainer_model"])
        self.fraud_bundle = joblib.load(fraud_path)

        risk_metrics_path = REPORTS_DIR / "risk_metrics.json"
        fraud_metrics_path = REPORTS_DIR / "fraud_metrics.json"
        if risk_metrics_path.exists():
            self.risk_metrics = json.loads(risk_metrics_path.read_text(encoding="utf-8"))
        if fraud_metrics_path.exists():
            self.fraud_metrics = json.loads(fraud_metrics_path.read_text(encoding="utf-8"))

        self.loaded = True
        logger.info("Loaded risk_model (%s) and fraud_model (%s)",
                    self.risk_bundle.get("selected_model_name"),
                    self.fraud_bundle.get("selected_model_name"))


registry = ModelRegistry()
