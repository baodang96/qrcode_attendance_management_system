"""
Train, cross-validate, calibrate, and evaluate Model 2: Attendance Fraud / Anomaly Detection.
Combines Unsupervised Isolation Forest + Supervised Calibrated XGBoost into a Hybrid Ensemble.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from training.features import FRAUD_FEATURES
from training.train_risk_model import group_stratified_split
from training.metrics_utils import (
    compute_binary_metrics,
    compute_threshold_analysis,
    plot_calibration_curves,
    plot_confusion_matrix,
    plot_correlation_heatmap,
    plot_model_comparison,
    plot_pr_curves,
    plot_roc_curves,
)

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"
DATASETS_DIR = ARTIFACTS_DIR / "datasets"
MODELS_DIR = ARTIFACTS_DIR / "models"
REPORTS_DIR = ARTIFACTS_DIR / "reports"


def _iforest_anomaly_prob(iforest: IsolationForest, scaler: StandardScaler, X: pd.DataFrame, min_s: float, max_s: float) -> np.ndarray:
    """Convert Isolation Forest decision_function (higher=normal) into normalized [0, 1] anomaly score."""
    raw_anom = -iforest.decision_function(scaler.transform(X))
    denom = max(max_s - min_s, 1e-6)
    return np.clip((raw_anom - min_s) / denom, 0.0, 1.0)


def train_and_evaluate() -> dict:
    t0 = time.perf_counter()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(DATASETS_DIR / "fraud_dataset.csv")
    train_df, val_df, test_df = group_stratified_split(df, "label_fraud", "student_id", seed=42)

    train_val_df = pd.concat([train_df, val_df], ignore_index=True)
    X_tv = train_val_df[FRAUD_FEATURES]
    y_tv = train_val_df["label_fraud"].to_numpy()
    groups_tv = train_val_df["student_id"].to_numpy()

    X_test = test_df[FRAUD_FEATURES]
    y_test = test_df["label_fraud"].to_numpy()

    # Dataset descriptive stats & correlation heatmap
    stats_df = df[FRAUD_FEATURES].describe().T[["min", "mean", "std", "50%", "max"]].round(4)
    stats_df.to_csv(REPORTS_DIR / "fraud_dataset_summary.csv")
    plot_correlation_heatmap(
        df,
        FRAUD_FEATURES,
        "Fraud Dataset Feature Correlation Heatmap",
        REPORTS_DIR / "fraud_correlation_heatmap.png",
    )

    # 1. Unsupervised Isolation Forest (fit only on normal samples in train_val)
    scaler = StandardScaler()
    X_tv_scaled = scaler.fit_transform(X_tv)
    X_tv_normal_scaled = X_tv_scaled[y_tv == 0]

    iforest = IsolationForest(
        n_estimators=200,
        contamination=0.09,
        random_state=42,
        n_jobs=-1,
    )
    iforest.fit(X_tv_normal_scaled)
    tv_anom_raw = -iforest.decision_function(X_tv_scaled)
    if_min = float(np.percentile(tv_anom_raw, 1))
    if_max = float(np.percentile(tv_anom_raw, 99))
    y_prob_if_test = _iforest_anomaly_prob(iforest, scaler, X_test, if_min, if_max)

    # 2. Supervised Random Forest & Calibrated XGBoost + 5-fold Group CV
    pos_weight = float((y_tv == 0).sum() / max((y_tv == 1).sum(), 1))
    sgkf = StratifiedGroupKFold(n_splits=5)

    rf_cv_f1, rf_cv_auc = [], []
    xgb_cv_f1, xgb_cv_auc = [], []
    for tr_idx, va_idx in sgkf.split(X_tv, y_tv, groups_tv):
        rf_tmp = RandomForestClassifier(
            n_estimators=200, max_depth=12, min_samples_leaf=3, class_weight="balanced", random_state=42, n_jobs=-1
        )
        rf_tmp.fit(X_tv.iloc[tr_idx], y_tv[tr_idx])
        m_rf = compute_binary_metrics(y_tv[va_idx], rf_tmp.predict_proba(X_tv.iloc[va_idx])[:, 1])
        rf_cv_f1.append(m_rf["f1_score"])
        rf_cv_auc.append(m_rf["roc_auc"])

        xgb_tmp = XGBClassifier(
            n_estimators=220, max_depth=5, learning_rate=0.06, subsample=0.85, colsample_bytree=0.85,
            scale_pos_weight=pos_weight, eval_metric="logloss", random_state=42, n_jobs=-1
        )
        xgb_tmp.fit(X_tv.iloc[tr_idx], y_tv[tr_idx])
        m_xgb = compute_binary_metrics(y_tv[va_idx], xgb_tmp.predict_proba(X_tv.iloc[va_idx])[:, 1])
        xgb_cv_f1.append(m_xgb["f1_score"])
        xgb_cv_auc.append(m_xgb["roc_auc"])

    rf_model = RandomForestClassifier(
        n_estimators=200, max_depth=12, min_samples_leaf=3, class_weight="balanced", random_state=42, n_jobs=-1
    )
    rf_model.fit(X_tv, y_tv)
    y_prob_rf_test = rf_model.predict_proba(X_test)[:, 1]

    xgb_base = XGBClassifier(
        n_estimators=220, max_depth=5, learning_rate=0.06, subsample=0.85, colsample_bytree=0.85,
        eval_metric="logloss", random_state=42, n_jobs=-1
    )
    xgb_calibrated = CalibratedClassifierCV(xgb_base, method="sigmoid", cv=5)
    xgb_calibrated.fit(X_tv, y_tv)
    y_prob_xgb_test = xgb_calibrated.predict_proba(X_test)[:, 1]

    # Raw XGBoost for feature importance
    xgb_raw = XGBClassifier(
        n_estimators=220, max_depth=5, learning_rate=0.06, subsample=0.85, colsample_bytree=0.85,
        scale_pos_weight=pos_weight, eval_metric="logloss", random_state=42, n_jobs=-1
    )
    xgb_raw.fit(X_tv, y_tv)

    # 3. Hybrid Ensemble (0.80 Calibrated XGBoost + 0.20 Normalized Isolation Forest)
    xgb_weight = 0.80
    iforest_weight = 0.20
    y_prob_hybrid_test = np.clip(xgb_weight * y_prob_xgb_test + iforest_weight * y_prob_if_test, 0.0, 1.0)

    m_if = compute_binary_metrics(y_test, y_prob_if_test)
    m_if.update({"model": "Isolation Forest (Unsupervised)", "cv_f1_mean": m_if["f1_score"], "cv_f1_std": 0.0, "cv_auc_mean": m_if["roc_auc"], "cv_auc_std": 0.0})

    m_rf = compute_binary_metrics(y_test, y_prob_rf_test)
    m_rf.update({"model": "Random Forest", "cv_f1_mean": round(float(np.mean(rf_cv_f1)), 4), "cv_f1_std": round(float(np.std(rf_cv_f1)), 4), "cv_auc_mean": round(float(np.mean(rf_cv_auc)), 4), "cv_auc_std": round(float(np.std(rf_cv_auc)), 4)})

    m_xgb = compute_binary_metrics(y_test, y_prob_xgb_test)
    m_xgb.update({"model": "XGBoost (Calibrated)", "cv_f1_mean": round(float(np.mean(xgb_cv_f1)), 4), "cv_f1_std": round(float(np.std(xgb_cv_f1)), 4), "cv_auc_mean": round(float(np.mean(xgb_cv_auc)), 4), "cv_auc_std": round(float(np.std(xgb_cv_auc)), 4)})

    m_hyb = compute_binary_metrics(y_test, y_prob_hybrid_test)
    m_hyb.update({"model": "Hybrid Ensemble (XGB + IForest)", "cv_f1_mean": m_xgb["cv_f1_mean"], "cv_f1_std": m_xgb["cv_f1_std"], "cv_auc_mean": m_xgb["cv_auc_mean"], "cv_auc_std": m_xgb["cv_auc_std"]})

    comparison_rows = [m_if, m_rf, m_xgb, m_hyb]
    comp_df = pd.DataFrame(comparison_rows)
    comp_df.to_csv(REPORTS_DIR / "fraud_model_comparison.csv", index=False)

    roc_curves = {
        "Isolation Forest": (y_test, y_prob_if_test),
        "Random Forest": (y_test, y_prob_rf_test),
        "XGBoost (Calibrated)": (y_test, y_prob_xgb_test),
        "Hybrid Ensemble": (y_test, y_prob_hybrid_test),
    }

    plot_model_comparison(comp_df, "Attendance Fraud Detection: Model Comparison (Test Set)", REPORTS_DIR / "fraud_model_comparison.png")
    plot_confusion_matrix(
        y_test,
        (y_prob_hybrid_test >= 0.5).astype(int),
        labels=["Hợp lệ (0)", "Gian lận (1)"],
        title="Fraud Detection Confusion Matrix (Hybrid Ensemble)",
        out_path=REPORTS_DIR / "fraud_confusion_matrix.png",
    )
    plot_roc_curves(roc_curves, "Fraud Detection: ROC Curves (Test Set)", REPORTS_DIR / "fraud_roc_curve.png")
    plot_pr_curves(roc_curves, "Fraud Detection: Precision-Recall Curves (Test Set)", REPORTS_DIR / "fraud_pr_curve.png")
    plot_calibration_curves(
        {"XGBoost (Calibrated)": (y_test, y_prob_xgb_test), "Hybrid Ensemble": (y_test, y_prob_hybrid_test)},
        "Fraud Detection: Reliability Diagram (Calibration)",
        REPORTS_DIR / "fraud_calibration_curve.png",
    )

    # Per-scenario detection recall on test set
    scenario_recall = {}
    for sc in ["fake_gps_off_cluster", "shared_device_proxy", "pin_chat_sharing", "impossible_travel"]:
        mask = (test_df["scenario"] == sc).to_numpy()
        if mask.sum() > 0:
            detected_04 = float((y_prob_hybrid_test[mask] >= 0.40).mean())
            detected_05 = float((y_prob_hybrid_test[mask] >= 0.50).mean())
            scenario_recall[sc] = {
                "count": int(mask.sum()),
                "recall_at_0_40": round(detected_04, 4),
                "recall_at_0_50": round(detected_05, 4),
            }

    feat_imp = sorted(
        [{"feature": f, "importance": round(float(v), 4)} for f, v in zip(FRAUD_FEATURES, xgb_raw.feature_importances_)],
        key=lambda x: x["importance"],
        reverse=True,
    )

    threshold_analysis = compute_threshold_analysis(y_test, y_prob_hybrid_test)

    # Save production bundle
    bundle = {
        "xgb_calibrated": xgb_calibrated,
        "iforest": iforest,
        "scaler": scaler,
        "if_min": if_min,
        "if_max": if_max,
        "xgb_weight": xgb_weight,
        "iforest_weight": iforest_weight,
        "features": FRAUD_FEATURES,
        "version": "1.0.0",
        "selected_model_name": "Hybrid Ensemble (XGBoost + Isolation Forest)",
    }
    joblib.dump(bundle, MODELS_DIR / "fraud_model.joblib")

    elapsed = round(time.perf_counter() - t0, 2)
    summary = {
        "selected_model": "Hybrid Ensemble (XGBoost + Isolation Forest)",
        "training_seconds": elapsed,
        "split": {
            "train_rows": len(train_df),
            "val_rows": len(val_df),
            "test_rows": len(test_df),
        },
        "comparison": comparison_rows,
        "best_metrics": m_hyb,
        "scenario_recall": scenario_recall,
        "threshold_analysis": threshold_analysis,
        "feature_importance": feat_imp,
    }
    with open(REPORTS_DIR / "fraud_metrics.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(f"[Fraud Model] Done in {elapsed}s | ROC-AUC={m_hyb['roc_auc']:.4f} | PR-AUC={m_hyb['pr_auc']:.4f} | F1={m_hyb['f1_score']:.4f} | Brier={m_hyb['brier_score']:.4f} | ECE={m_hyb['ece']:.4f}")
    return summary


if __name__ == "__main__":
    train_and_evaluate()
