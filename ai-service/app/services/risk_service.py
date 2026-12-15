"""Inference & SHAP explanation service for Early Exam-Ban Risk Prediction."""

from __future__ import annotations

import numpy as np
import pandas as pd

from app.api.schemas import (
    FeatureContribution,
    RiskPredictRequest,
    RiskPredictResponse,
    RiskStudentInput,
    RiskStudentPrediction,
)
from app.core.config import RISK_HIGH_THRESHOLD, RISK_MEDIUM_THRESHOLD
from app.core.model_registry import registry
from training.features import RISK_FEATURES, RISK_FEATURE_LABELS_VI


def _risk_level(prob: float) -> str:
    if prob >= RISK_HIGH_THRESHOLD:
        return "HIGH"
    if prob >= RISK_MEDIUM_THRESHOLD:
        return "MEDIUM"
    return "LOW"


def _confidence_level(sessions_held: int) -> str:
    if sessions_held < 3:
        return "LOW"
    if sessions_held <= 5:
        return "MEDIUM"
    return "HIGH"


def _format_reason_vi(feature: str, value: float, shap_val: float) -> str:
    label = RISK_FEATURE_LABELS_VI.get(feature, feature)
    if shap_val > 0:
        if feature == "absence_rate":
            return f"Tỷ lệ vắng không phép cao ({value * 100:.0f}%)"
        if feature == "recent_absence_rate":
            return f"Vắng nhiều trong 3 buổi gần nhất ({value * 100:.0f}%)"
        if feature == "max_absence_streak":
            return f"Có chuỗi vắng liên tiếp {int(round(value))} buổi"
        if feature == "remaining_allowed_absences":
            rem = int(round(value))
            return "Đã hết hoặc vượt quỹ buổi được phép vắng" if rem <= 0 else f"Chỉ còn {rem} buổi được phép vắng"
        if feature == "late_reopen_ratio":
            return f"Tần suất điểm danh trễ cao ({value * 100:.0f}%)"
        if feature == "past_avg_attendance_rate":
            return f"Lịch sử chuyên cần các môn trước thấp ({value * 100:.0f}%)"
        if feature == "attendance_trend":
            return "Chuyên cần đang có xu hướng giảm mạnh gần đây"
        if feature == "early_morning_ratio":
            return f"Môn học có nhiều ca sáng sớm ({value * 100:.0f}%)"
        return f"{label} làm tăng nguy cơ cấm thi"
    else:
        if feature == "absence_rate":
            return f"Tỷ lệ vắng không phép thấp ({value * 100:.0f}%)"
        if feature == "remaining_allowed_absences":
            return f"Còn nhiều quỹ buổi được phép vắng ({int(round(value))} buổi)"
        if feature == "past_avg_attendance_rate":
            return f"Lịch sử chuyên cần trước đây tốt ({value * 100:.0f}%)"
        return f"{label} ở mức an toàn"


def predict_exam_ban_risk(req: RiskPredictRequest) -> RiskPredictResponse:
    bundle = registry.risk_bundle
    explainer = registry.risk_explainer
    assert bundle is not None and explainer is not None

    if not req.students:
        return RiskPredictResponse(
            course_id=req.course_id,
            model_version=bundle["version"],
            predictions=[],
        )

    rows = [
        {feat: getattr(st, feat) for feat in RISK_FEATURES}
        for st in req.students
    ]
    X = pd.DataFrame(rows, columns=RISK_FEATURES)

    probs = bundle["calibrated_model"].predict_proba(X)[:, 1]
    shap_vals = explainer.shap_values(X)
    if isinstance(shap_vals, list):
        shap_vals = shap_vals[-1]

    predictions: list[RiskStudentPrediction] = []
    for idx, st in enumerate(req.students):
        prob = float(np.clip(probs[idx], 0.0, 1.0))
        sv = shap_vals[idx]

        # Sort features by absolute SHAP impact
        order = np.argsort(np.abs(sv))[::-1]
        top_factors: list[FeatureContribution] = []
        reasons: list[str] = []

        # Prioritize risk-increasing reasons if MEDIUM/HIGH; otherwise show top factors
        if prob >= RISK_MEDIUM_THRESHOLD:
            pos_indices = [i for i in order if sv[i] > 0.05][:3]
            chosen = pos_indices if pos_indices else list(order[:3])
        else:
            chosen = list(order[:3])

        for i in chosen:
            feat = RISK_FEATURES[i]
            val = float(X.iloc[idx, i])
            s_val = float(sv[i])
            top_factors.append(
                FeatureContribution(
                    feature=feat,
                    label_vi=RISK_FEATURE_LABELS_VI.get(feat, feat),
                    shap_value=round(s_val, 4),
                    direction="INCREASE_RISK" if s_val >= 0 else "DECREASE_RISK",
                )
            )
            reasons.append(_format_reason_vi(feat, val, s_val))

        if st.sessions_held < 3:
            reasons.append("Lưu ý: Lớp mới học dưới 3 buổi nên độ tin cậy dự báo còn thấp.")

        predictions.append(
            RiskStudentPrediction(
                student_id=st.student_id,
                risk_probability=round(prob, 4),
                risk_percent=round(prob * 100.0, 1),
                risk_level=_risk_level(prob),
                confidence_level=_confidence_level(st.sessions_held),
                reasons=reasons,
                top_factors=top_factors,
            )
        )

    return RiskPredictResponse(
        course_id=req.course_id,
        model_version=bundle["version"],
        predictions=predictions,
    )
