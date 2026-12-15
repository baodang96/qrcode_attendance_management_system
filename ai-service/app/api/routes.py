"""FastAPI route definitions for AI Analytics Service."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.api.schemas import (
    FraudPredictRequest,
    FraudPredictResponse,
    RiskPredictRequest,
    RiskPredictResponse,
)
from app.core.config import SERVICE_VERSION
from app.core.model_registry import registry
from app.services.fraud_service import predict_fraud_scores
from app.services.risk_service import predict_exam_ban_risk

router = APIRouter()


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok" if registry.loaded else "degraded",
        "version": SERVICE_VERSION,
        "models_loaded": registry.loaded,
    }


@router.post("/predict/exam-ban-risk", response_model=RiskPredictResponse)
def predict_risk(req: RiskPredictRequest) -> RiskPredictResponse:
    if not registry.loaded:
        raise HTTPException(status_code=503, detail="AI models are not loaded")
    return predict_exam_ban_risk(req)


@router.post("/predict/fraud-score", response_model=FraudPredictResponse)
def predict_fraud(req: FraudPredictRequest) -> FraudPredictResponse:
    if not registry.loaded:
        raise HTTPException(status_code=503, detail="AI models are not loaded")
    return predict_fraud_scores(req)


@router.get("/models/metrics")
def get_model_metrics() -> dict:
    if not registry.loaded:
        raise HTTPException(status_code=503, detail="AI models are not loaded")
    return {
        "service_version": SERVICE_VERSION,
        "risk_model": registry.risk_metrics,
        "fraud_model": registry.fraud_metrics,
    }
