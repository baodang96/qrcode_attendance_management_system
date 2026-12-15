"""Hybrid Ensemble (Calibrated XGBoost + Isolation Forest) Fraud / Anomaly Scoring Service."""

from __future__ import annotations

import numpy as np
import pandas as pd

from app.api.schemas import (
    FraudPredictRequest,
    FraudPredictResponse,
    FraudRecordInput,
    FraudRecordPrediction,
)
from app.core.config import FRAUD_HIGH_RISK_THRESHOLD, FRAUD_SUSPICIOUS_THRESHOLD
from app.core.model_registry import registry
from training.features import FRAUD_FEATURES


def _fraud_level(score: float) -> str:
    if score >= FRAUD_HIGH_RISK_THRESHOLD:
        return "HIGH_RISK"
    if score >= FRAUD_SUSPICIOUS_THRESHOLD:
        return "SUSPICIOUS"
    return "NORMAL"


def _confidence_level(rec: FraudRecordInput) -> str:
    if rec.has_gps == 0 or rec.session_scan_count < 3:
        return "MEDIUM"
    return "HIGH"


def _explain_fraud_vi(rec: FraudRecordInput, fraud_score: float, if_score: float) -> list[str]:
    reasons: list[str] = []
    if rec.distance_to_class_centroid_m >= 50:
        reasons.append(f"Vị trí GPS lệch tâm cụm lớp học {rec.distance_to_class_centroid_m:.0f}m")
    if rec.distance_to_session_m >= 60:
        reasons.append(f"Khoảng cách tới tâm điểm danh lớn ({rec.distance_to_session_m:.0f}m)")
    if rec.device_shared_student_count >= 2:
        reasons.append(f"Thiết bị dùng chung cho {rec.device_shared_student_count} sinh viên trong 7 ngày gần nhất")
    if rec.student_device_switch_count >= 3:
        reasons.append(f"Sinh viên đổi {rec.student_device_switch_count} thiết bị khác nhau trong 30 ngày")
    if rec.impossible_travel_speed_kmh >= 60:
        reasons.append(f"Vận tốc di chuyển bất thường giữa 2 phiên ({rec.impossible_travel_speed_kmh:.0f} km/h)")
    if rec.used_pin_fallback == 1 and (rec.has_gps == 0 or rec.delay_zscore_in_session >= 1.5):
        reasons.append("Nhập mã PIN dự phòng kèm tín hiệu GPS/thời điểm bất thường")
    if rec.has_gps == 0 and fraud_score >= FRAUD_SUSPICIOUS_THRESHOLD:
        reasons.append("Không có tọa độ GPS khi điểm danh")
    if rec.delay_zscore_in_session >= 2.0:
        reasons.append(f"Thời điểm quét trễ bất thường so với cả lớp (Z-score = {rec.delay_zscore_in_session:.1f})")
    if if_score >= 0.70 and not reasons:
        reasons.append("Hành vi điểm danh sai lệch mạnh so với phân phối bình thường (Isolation Forest)")

    if not reasons:
        if fraud_score >= FRAUD_SUSPICIOUS_THRESHOLD:
            reasons.append("Tổ hợp nhiều dấu hiệu bất thường nhẹ (cần giảng viên đối chiếu)")
        else:
            reasons.append("Hành vi điểm danh nằm trong ngưỡng bình thường")
    return reasons[:4]


def predict_fraud_scores(req: FraudPredictRequest) -> FraudPredictResponse:
    bundle = registry.fraud_bundle
    assert bundle is not None

    if not req.records:
        return FraudPredictResponse(
            session_id=req.session_id,
            model_version=bundle["version"],
            predictions=[],
        )

    rows = [
        {feat: getattr(rec, feat) for feat in FRAUD_FEATURES}
        for rec in req.records
    ]
    X = pd.DataFrame(rows, columns=FRAUD_FEATURES)

    xgb_probs = bundle["xgb_calibrated"].predict_proba(X)[:, 1]

    scaler = bundle["scaler"]
    iforest = bundle["iforest"]
    raw_anom = -iforest.decision_function(scaler.transform(X))
    denom = max(bundle["if_max"] - bundle["if_min"], 1e-6)
    if_scores = np.clip((raw_anom - bundle["if_min"]) / denom, 0.0, 1.0)

    hybrid_scores = np.clip(
        bundle["xgb_weight"] * xgb_probs + bundle["iforest_weight"] * if_scores,
        0.0,
        1.0,
    )

    predictions: list[FraudRecordPrediction] = []
    for idx, rec in enumerate(req.records):
        score = float(hybrid_scores[idx])
        xgb_p = float(xgb_probs[idx])
        if_s = float(if_scores[idx])
        predictions.append(
            FraudRecordPrediction(
                record_id=rec.record_id,
                student_id=rec.student_id,
                fraud_score=round(score, 4),
                fraud_percent=round(score * 100.0, 1),
                fraud_level=_fraud_level(score),
                confidence_level=_confidence_level(rec),
                xgb_probability=round(xgb_p, 4),
                iforest_anomaly_score=round(if_s, 4),
                reasons=_explain_fraud_vi(rec, score, if_s),
            )
        )

    return FraudPredictResponse(
        session_id=req.session_id,
        model_version=bundle["version"],
        predictions=predictions,
    )
