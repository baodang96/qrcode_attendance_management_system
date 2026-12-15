"""Comprehensive pytest suite for AI Analytics Service (artifacts, metrics, API contracts, edge cases, latency)."""

from __future__ import annotations

import json
import time
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.config import MODELS_DIR, REPORTS_DIR
from app.main import app


def test_trained_artifacts_and_report_exist():
    assert (MODELS_DIR / "risk_model.joblib").exists()
    assert (MODELS_DIR / "fraud_model.joblib").exists()
    assert (REPORTS_DIR / "AI_MODEL_REPORT.md").exists()
    assert (REPORTS_DIR / "risk_metrics.json").exists()
    assert (REPORTS_DIR / "fraud_metrics.json").exists()
    for chart in [
        "risk_model_comparison.png",
        "risk_confusion_matrix.png",
        "risk_roc_curve.png",
        "risk_calibration_curve.png",
        "risk_shap_summary.png",
        "fraud_model_comparison.png",
        "fraud_confusion_matrix.png",
        "fraud_pr_curve.png",
        "fraud_calibration_curve.png",
    ]:
        assert (REPORTS_DIR / chart).exists(), f"Missing chart: {chart}"


def test_model_quality_and_calibration_thresholds():
    risk_m = json.loads((REPORTS_DIR / "risk_metrics.json").read_text(encoding="utf-8"))
    fraud_m = json.loads((REPORTS_DIR / "fraud_metrics.json").read_text(encoding="utf-8"))

    # Risk model quality & calibration bars
    assert risk_m["best_metrics"]["roc_auc"] >= 0.85
    assert risk_m["best_metrics"]["f1_score"] >= 0.72
    assert risk_m["best_metrics"]["ece"] <= 0.08
    assert risk_m["best_metrics"]["brier_score"] <= 0.16

    # Fraud model quality & calibration bars
    assert fraud_m["best_metrics"]["roc_auc"] >= 0.92
    assert fraud_m["best_metrics"]["pr_auc"] >= 0.82
    assert fraud_m["best_metrics"]["f1_score"] >= 0.75
    assert fraud_m["best_metrics"]["ece"] <= 0.08


def test_health_and_metrics_endpoints():
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["models_loaded"] is True

        m_res = client.get("/models/metrics")
        assert m_res.status_code == 200
        m_body = m_res.json()
        assert m_body["risk_model"]["selected_model"] == "XGBoost (Calibrated)"
        assert "Hybrid Ensemble" in m_body["fraud_model"]["selected_model"]


def test_exam_ban_risk_predictions_and_latency():
    with TestClient(app) as client:
        payload = {
            "course_id": "COURSE_TEST_1",
            "students": [
                {
                    # Diligent student: 0 absences in 6 sessions
                    "student_id": "SV_SAFE",
                    "sessions_held": 6,
                    "progress_ratio": 0.4,
                    "absence_rate": 0.0,
                    "excused_rate": 0.0,
                    "max_absence_streak": 0,
                    "recent_absence_rate": 0.0,
                    "attendance_trend": 0.0,
                    "late_reopen_ratio": 0.0,
                    "avg_scan_delay_sec": 25.0,
                    "early_morning_ratio": 0.0,
                    "remaining_allowed_absences": 3,
                    "past_avg_attendance_rate": 0.96,
                    "class_avg_attendance_rate": 0.88,
                },
                {
                    # High risk student: missed 3 of 6 sessions, 2 in a row
                    "student_id": "SV_DANGER",
                    "sessions_held": 6,
                    "progress_ratio": 0.4,
                    "absence_rate": 0.5,
                    "excused_rate": 0.0,
                    "max_absence_streak": 2,
                    "recent_absence_rate": 0.67,
                    "attendance_trend": 0.34,
                    "late_reopen_ratio": 0.5,
                    "avg_scan_delay_sec": 210.0,
                    "early_morning_ratio": 1.0,
                    "remaining_allowed_absences": 0,
                    "past_avg_attendance_rate": 0.62,
                    "class_avg_attendance_rate": 0.85,
                },
                {
                    # Edge case: only 2 sessions held -> LOW confidence
                    "student_id": "SV_EARLY",
                    "sessions_held": 2,
                    "progress_ratio": 0.133,
                    "absence_rate": 0.0,
                    "excused_rate": 0.0,
                    "max_absence_streak": 0,
                    "recent_absence_rate": 0.0,
                    "attendance_trend": 0.0,
                    "late_reopen_ratio": 0.0,
                    "avg_scan_delay_sec": 30.0,
                    "early_morning_ratio": 0.0,
                    "remaining_allowed_absences": 3,
                    "past_avg_attendance_rate": 0.85,
                    "class_avg_attendance_rate": 0.85,
                },
            ],
        }
        t0 = time.perf_counter()
        res = client.post("/predict/exam-ban-risk", json=payload)
        elapsed_ms = (time.perf_counter() - t0) * 1000

        assert res.status_code == 200
        assert elapsed_ms < 500, f"Inference took too long: {elapsed_ms:.1f}ms"
        preds = {p["student_id"]: p for p in res.json()["predictions"]}

        assert preds["SV_SAFE"]["risk_level"] == "LOW"
        assert preds["SV_SAFE"]["risk_probability"] < 0.30
        assert preds["SV_SAFE"]["confidence_level"] == "HIGH"

        assert preds["SV_DANGER"]["risk_level"] == "HIGH"
        assert preds["SV_DANGER"]["risk_probability"] >= 0.70
        assert len(preds["SV_DANGER"]["reasons"]) >= 1
        assert len(preds["SV_DANGER"]["top_factors"]) >= 1

        assert preds["SV_EARLY"]["confidence_level"] == "LOW"


def test_fraud_score_predictions_and_edge_cases():
    with TestClient(app) as client:
        payload = {
            "session_id": 101,
            "records": [
                {
                    # Normal scan in classroom
                    "record_id": "1",
                    "student_id": "SV_NORMAL",
                    "session_scan_count": 35,
                    "distance_to_session_m": 12.0,
                    "distance_to_class_centroid_m": 8.0,
                    "has_gps": 1,
                    "scan_delay_sec": 40.0,
                    "delay_zscore_in_session": -0.2,
                    "used_pin_fallback": 0,
                    "device_shared_student_count": 1,
                    "student_device_switch_count": 1,
                    "impossible_travel_speed_kmh": 2.0,
                    "is_reopened_session": 0,
                },
                {
                    # Obvious fraud: fake GPS off cluster + shared device + impossible travel
                    "record_id": "2",
                    "student_id": "SV_CHEATER",
                    "session_scan_count": 35,
                    "distance_to_session_m": 140.0,
                    "distance_to_class_centroid_m": 165.0,
                    "has_gps": 1,
                    "scan_delay_sec": 320.0,
                    "delay_zscore_in_session": 2.8,
                    "used_pin_fallback": 1,
                    "device_shared_student_count": 4,
                    "student_device_switch_count": 3,
                    "impossible_travel_speed_kmh": 180.0,
                    "is_reopened_session": 1,
                },
                {
                    # Missing GPS -> MEDIUM confidence
                    "record_id": "3",
                    "student_id": "SV_NOGPS",
                    "session_scan_count": 35,
                    "distance_to_session_m": 0.0,
                    "distance_to_class_centroid_m": 0.0,
                    "has_gps": 0,
                    "scan_delay_sec": 60.0,
                    "delay_zscore_in_session": 0.1,
                    "used_pin_fallback": 0,
                    "device_shared_student_count": 1,
                    "student_device_switch_count": 1,
                    "impossible_travel_speed_kmh": 0.0,
                    "is_reopened_session": 0,
                },
            ],
        }
        res = client.post("/predict/fraud-score", json=payload)
        assert res.status_code == 200
        preds = {p["student_id"]: p for p in res.json()["predictions"]}

        assert preds["SV_NORMAL"]["fraud_level"] == "NORMAL"
        assert preds["SV_NORMAL"]["fraud_score"] < 0.40

        assert preds["SV_CHEATER"]["fraud_level"] == "HIGH_RISK"
        assert preds["SV_CHEATER"]["fraud_score"] >= 0.70
        assert len(preds["SV_CHEATER"]["reasons"]) >= 2

        assert preds["SV_NOGPS"]["confidence_level"] == "MEDIUM"


def test_empty_batch_requests():
    with TestClient(app) as client:
        r1 = client.post("/predict/exam-ban-risk", json={"course_id": "C1", "students": []})
        assert r1.status_code == 200
        assert r1.json()["predictions"] == []

        r2 = client.post("/predict/fraud-score", json={"session_id": 1, "records": []})
        assert r2.status_code == 200
        assert r2.json()["predictions"] == []
