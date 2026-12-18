"""
Train, cross-validate, calibrate, explain (SHAP), and evaluate Model 1: Early Exam-Ban Risk Prediction.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from training.features import RISK_FEATURES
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


def group_stratified_split(df: pd.DataFrame, target_col: str, group_col: str, seed: int = 42):
    """Split into 70% train / 15% val / 15% test grouped by student_id to prevent data leakage."""
    student_labels = df.groupby(group_col)[target_col].max().reset_index()
    rng = np.random.default_rng(seed)

    pos_ids = student_labels[student_labels[target_col] == 1][group_col].to_numpy()
    neg_ids = student_labels[student_labels[target_col] == 0][group_col].to_numpy()
    rng.shuffle(pos_ids)
    rng.shuffle(neg_ids)

    def split_arr(arr):
        n = len(arr)
        n_train = int(0.70 * n)
        n_val = int(0.15 * n)
        return set(arr[:n_train]), set(arr[n_train:n_train + n_val]), set(arr[n_train + n_val:])

    p_tr, p_va, p_te = split_arr(pos_ids)
    n_tr, n_va, n_te = split_arr(neg_ids)

    train_ids = p_tr | n_tr
    val_ids = p_va | n_va
    test_ids = p_te | n_te

    train_df = df[df[group_col].isin(train_ids)].reset_index(drop=True)
    val_df = df[df[group_col].isin(val_ids)].reset_index(drop=True)
    test_df = df[df[group_col].isin(test_ids)].reset_index(drop=True)
    return train_df, val_df, test_df


def train_and_evaluate() -> dict:
    t0 = time.perf_counter()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(DATASETS_DIR / "risk_dataset.csv")
    train_df, val_df, test_df = group_stratified_split(df, "label_exam_banned", "student_id", seed=42)

    X_train, y_train = train_df[RISK_FEATURES], train_df["label_exam_banned"].to_numpy()
    X_val, y_val = val_df[RISK_FEATURES], val_df["label_exam_banned"].to_numpy()
    X_test, y_test = test_df[RISK_FEATURES], test_df["label_exam_banned"].to_numpy()

    # Save descriptive dataset statistics & correlation heatmap
    stats_df = df[RISK_FEATURES].describe().T[["min", "mean", "std", "50%", "max"]].round(4)
    stats_df.to_csv(REPORTS_DIR / "risk_dataset_summary.csv")
    plot_correlation_heatmap(
        df,
        RISK_FEATURES,
        "Risk Dataset Feature Correlation Heatmap",
        REPORTS_DIR / "risk_correlation_heatmap.png",
    )

    pos_weight = float((y_train == 0).sum() / max((y_train == 1).sum(), 1))

    candidates = {
        "Logistic Regression": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ]),
        "Random Forest": RandomForestClassifier(
            n_estimators=220,
            max_depth=10,
            min_samples_leaf=4,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1,
        ),
        "XGBoost": XGBClassifier(
            n_estimators=240,
            max_depth=5,
            learning_rate=0.06,
            subsample=0.85,
            colsample_bytree=0.85,
            scale_pos_weight=pos_weight,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        ),
    }

    # 5-fold Group-Stratified Cross-Validation on Train+Val
    train_val_df = pd.concat([train_df, val_df], ignore_index=True)
    X_tv = train_val_df[RISK_FEATURES]
    y_tv = train_val_df["label_exam_banned"].to_numpy()
    groups_tv = train_val_df["student_id"].to_numpy()
    sgkf = StratifiedGroupKFold(n_splits=5)

    comparison_rows = []
    roc_curves = {}
    pr_curves = {}
    cal_curves = {}
    fitted_models = {}

    for name, model in candidates.items():
        # 5-fold CV
        cv_f1, cv_auc = [], []
        for tr_idx, va_idx in sgkf.split(X_tv, y_tv, groups_tv):
            m_clone = _clone_model(name, pos_weight)
            m_clone.fit(X_tv.iloc[tr_idx], y_tv[tr_idx])
            p_va = m_clone.predict_proba(X_tv.iloc[va_idx])[:, 1]
            m_cv = compute_binary_metrics(y_tv[va_idx], p_va)
            cv_f1.append(m_cv["f1_score"])
            cv_auc.append(m_cv["roc_auc"])

        # Fit on full train+val and evaluate on held-out test
        model.fit(X_tv, y_tv)
        y_prob_test = model.predict_proba(X_test)[:, 1]
        metrics = compute_binary_metrics(y_test, y_prob_test)
        metrics["model"] = name
        metrics["cv_f1_mean"] = round(float(np.mean(cv_f1)), 4)
        metrics["cv_f1_std"] = round(float(np.std(cv_f1)), 4)
        metrics["cv_auc_mean"] = round(float(np.mean(cv_auc)), 4)
        metrics["cv_auc_std"] = round(float(np.std(cv_auc)), 4)
        comparison_rows.append(metrics)

        roc_curves[name] = (y_test, y_prob_test)
        pr_curves[name] = (y_test, y_prob_test)
        cal_curves[name] = (y_test, y_prob_test)
        fitted_models[name] = model

    # Calibrated XGBoost (Platt / Sigmoid calibration with 5-fold Group-Stratified CV) for well-calibrated probabilities
    xgb_base_for_cal = XGBClassifier(
        n_estimators=160,
        max_depth=3,
        min_child_weight=5,
        reg_lambda=3.0,
        learning_rate=0.05,
        subsample=0.85,
        colsample_bytree=0.85,
        eval_metric="logloss",
        random_state=42,
        n_jobs=-1,
    )
    cal_cv_splits = list(sgkf.split(X_tv, y_tv, groups_tv))
    calibrated_xgb = CalibratedClassifierCV(xgb_base_for_cal, method="sigmoid", cv=cal_cv_splits)
    calibrated_xgb.fit(X_tv, y_tv)
    y_prob_cal = calibrated_xgb.predict_proba(X_test)[:, 1]
    cal_metrics = compute_binary_metrics(y_test, y_prob_cal)
    cal_metrics["model"] = "XGBoost (Calibrated)"
    cal_metrics["cv_f1_mean"] = comparison_rows[-1]["cv_f1_mean"]
    cal_metrics["cv_f1_std"] = comparison_rows[-1]["cv_f1_std"]
    cal_metrics["cv_auc_mean"] = comparison_rows[-1]["cv_auc_mean"]
    cal_metrics["cv_auc_std"] = comparison_rows[-1]["cv_auc_std"]
    comparison_rows.append(cal_metrics)

    roc_curves["XGBoost (Calibrated)"] = (y_test, y_prob_cal)
    pr_curves["XGBoost (Calibrated)"] = (y_test, y_prob_cal)
    cal_curves["XGBoost (Calibrated)"] = (y_test, y_prob_cal)

    comp_df = pd.DataFrame(comparison_rows)
    comp_df.to_csv(REPORTS_DIR / "risk_model_comparison.csv", index=False)

    # Plots
    plot_model_comparison(comp_df, "Early Exam-Ban Risk: Model Comparison (Test Set)", REPORTS_DIR / "risk_model_comparison.png")
    plot_confusion_matrix(
        y_test,
        (y_prob_cal >= 0.5).astype(int),
        labels=["An toàn (0)", "Cấm thi (1)"],
        title="Exam-Ban Risk Confusion Matrix (Calibrated XGBoost)",
        out_path=REPORTS_DIR / "risk_confusion_matrix.png",
    )
    plot_roc_curves(roc_curves, "Exam-Ban Risk: ROC Curves (Test Set)", REPORTS_DIR / "risk_roc_curve.png")
    plot_pr_curves(pr_curves, "Exam-Ban Risk: Precision-Recall Curves", REPORTS_DIR / "risk_pr_curve.png")
    plot_calibration_curves(cal_curves, "Exam-Ban Risk: Reliability Diagram (Calibration)", REPORTS_DIR / "risk_calibration_curve.png")

    # SHAP explanation on raw XGBoost booster
    raw_xgb = fitted_models["XGBoost"]
    explainer = shap.TreeExplainer(raw_xgb)
    X_shap_sample = X_test.sample(n=min(400, len(X_test)), random_state=42)
    shap_values = explainer.shap_values(X_shap_sample)

    plt.figure(figsize=(9, 6))
    shap.summary_plot(shap_values, X_shap_sample, show=False, max_display=12)
    plt.title("SHAP Summary Plot — Early Exam-Ban Risk", fontsize=12, fontweight="bold")
    plt.tight_layout()
    plt.savefig(REPORTS_DIR / "risk_shap_summary.png", dpi=300, bbox_inches="tight")
    plt.close()

    # Feature importance ranking from mean |SHAP|
    mean_abs_shap = np.abs(shap_values).mean(axis=0)
    feat_imp = sorted(
        [{"feature": f, "mean_abs_shap": round(float(v), 4)} for f, v in zip(RISK_FEATURES, mean_abs_shap)],
        key=lambda x: x["mean_abs_shap"],
        reverse=True,
    )

    threshold_analysis = compute_threshold_analysis(y_test, y_prob_cal)

    # Save production bundle (calibrated predictor + raw XGBoost for fast runtime SHAP)
    bundle = {
        "calibrated_model": calibrated_xgb,
        "explainer_model": raw_xgb,
        "features": RISK_FEATURES,
        "version": "1.0.0",
        "selected_model_name": "XGBoost (Calibrated)",
    }
    joblib.dump(bundle, MODELS_DIR / "risk_model.joblib")

    elapsed = round(time.perf_counter() - t0, 2)
    summary = {
        "selected_model": "XGBoost (Calibrated)",
        "training_seconds": elapsed,
        "split": {
            "train_rows": len(train_df),
            "val_rows": len(val_df),
            "test_rows": len(test_df),
            "train_students": int(train_df["student_id"].nunique()),
            "val_students": int(val_df["student_id"].nunique()),
            "test_students": int(test_df["student_id"].nunique()),
        },
        "comparison": comparison_rows,
        "best_metrics": cal_metrics,
        "threshold_analysis": threshold_analysis,
        "feature_importance_shap": feat_imp,
    }
    with open(REPORTS_DIR / "risk_metrics.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(f"[Risk Model] Done in {elapsed}s | ROC-AUC={cal_metrics['roc_auc']:.4f} | F1={cal_metrics['f1_score']:.4f} | Brier={cal_metrics['brier_score']:.4f} | ECE={cal_metrics['ece']:.4f}")
    return summary


def _clone_model(name: str, pos_weight: float):
    if name == "Logistic Regression":
        return Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
        ])
    if name == "Random Forest":
        return RandomForestClassifier(
            n_estimators=220,
            max_depth=10,
            min_samples_leaf=4,
            class_weight="balanced",
            random_state=42,
            n_jobs=-1,
        )
    return XGBClassifier(
        n_estimators=240,
        max_depth=5,
        learning_rate=0.06,
        subsample=0.85,
        colsample_bytree=0.85,
        scale_pos_weight=pos_weight,
        eval_metric="logloss",
        random_state=42,
        n_jobs=-1,
    )


if __name__ == "__main__":
    train_and_evaluate()
