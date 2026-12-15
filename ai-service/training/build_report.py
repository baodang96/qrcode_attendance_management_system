"""Auto-generate comprehensive Vietnamese thesis report AI_MODEL_REPORT.md from training artifacts."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
import pandas as pd

from training.features import RISK_FEATURE_LABELS_VI, FRAUD_FEATURE_LABELS_VI

ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"
DATASETS_DIR = ARTIFACTS_DIR / "datasets"
REPORTS_DIR = ARTIFACTS_DIR / "reports"


def _fmt_pct(v: float) -> str:
    return f"{v * 100:.2f}%"


def build_report() -> Path:
    with open(DATASETS_DIR / "dataset_metadata.json", "r", encoding="utf-8") as f:
        ds_meta = json.load(f)
    with open(REPORTS_DIR / "risk_metrics.json", "r", encoding="utf-8") as f:
        risk_m = json.load(f)
    with open(REPORTS_DIR / "fraud_metrics.json", "r", encoding="utf-8") as f:
        fraud_m = json.load(f)

    risk_stats = pd.read_csv(REPORTS_DIR / "risk_dataset_summary.csv", index_col=0)
    fraud_stats = pd.read_csv(REPORTS_DIR / "fraud_dataset_summary.csv", index_col=0)

    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    lines = [
        "# Báo Cáo Kỹ Thuật: Huấn Luyện, Đánh Giá & Độ Tin Cậy Mô Hình AI (`ai-service`)",
        "",
        f"*Ngày sinh báo cáo tự động:* `{now_str}`  ",
        "*Hệ thống:* QR Code Attendance Management System (IUH)  ",
        "*Kiến trúc:* Decoupled Offline Training & Online Inference Microservice (Python FastAPI + scikit-learn + XGBoost + SHAP)",
        "",
        "---",
        "",
        "## 1. Báo Cáo Tập Dữ Liệu Huấn Luyện (Dataset Report)",
        "",
        "### 1.1. Nguồn gốc & Chiến lược giải quyết Cold-Start",
        "- Do hệ thống mới được triển khai và dữ liệu điểm danh thực tế của sinh viên chịu ràng buộc bảo mật nội bộ, tập dữ liệu huấn luyện ban đầu áp dụng phương pháp **Domain-Grounded Synthetic Dataset** mô phỏng bám sát **quy chế đào tạo tín chỉ IUH** (15 buổi/học phần, ngưỡng cảnh báo vắng $\\ge 15\\%$, ngưỡng cấm thi vắng $\\ge 20\\%$ tương đương $\\ge 4$ buổi) và các tình huống gian lận thực tế (sai số GPS 5–20m, đổi thiết bị, chia sẻ mã PIN).",
        "- Dữ liệu được cố tình bổ sung **nhiễu ngẫu nhiên (stochastic noise)** như sự kiện ốm đột xuất, đi trễ ngẫu nhiên, mượn máy hiếm gặp để mô hình phản ánh đúng thực tế thay vì đạt điểm 100% ảo.",
        "- **Chống rò rỉ dữ liệu (Anti-Data Leakage):** Dữ liệu được chia theo tỷ lệ **70% Train / 15% Validation / 15% Test** bằng chiến lược **Group-aware Stratified Split** theo `student_id` (một sinh viên tuyệt đối không đồng thời xuất hiện ở cả tập Train và tập Test).",
        "- Kiến trúc hỗ trợ **Retraining trực tiếp từ PostgreSQL** khi hệ thống tích lũy đủ dữ liệu vận hành thực tế sau 1–2 học kỳ.",
        "",
        "### 1.2. Tổng quan Tập dữ liệu 1 — Dự báo sớm Nguy cơ Cấm thi",
        f"- **Quy mô:** `{ds_meta['risk']['n_samples']}` mẫu trích xuất từ `{ds_meta['risk']['n_students']}` hồ sơ sinh viên tại các mốc tiến độ sớm (buổi 3 → buổi 10).",
        f"- **Phân chia:** Train `{risk_m['split']['train_rows']}` mẫu (`{risk_m['split']['train_students']}` SV) | Val `{risk_m['split']['val_rows']}` mẫu (`{risk_m['split']['val_students']}` SV) | Test `{risk_m['split']['test_rows']}` mẫu (`{risk_m['split']['test_students']}` SV).",
        f"- **Tỷ lệ nhãn dương (Bị cấm thi cuối kỳ):** `{_fmt_pct(ds_meta['risk']['positive_rate'])}`.",
        f"- **Phân bố nhóm hành vi mô phỏng:** `{json.dumps(ds_meta['risk']['archetype_counts'], ensure_ascii=False)}`.",
        "",
        "| Đặc trưng (Feature) | Ý nghĩa | Min | Mean | Std | Median | Max |",
        "| :--- | :--- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for feat, row in risk_stats.iterrows():
        vi = RISK_FEATURE_LABELS_VI.get(feat, feat)
        lines.append(f"| `{feat}` | {vi} | {row['min']} | {row['mean']} | {row['std']} | {row['50%']} | {row['max']} |")

    lines += [
        "",
        "![Risk Correlation Heatmap](risk_correlation_heatmap.png)",
        "",
        "### 1.3. Tổng quan Tập dữ liệu 2 — Phát hiện Gian lận Điểm danh",
        f"- **Quy mô:** `{ds_meta['fraud']['n_samples']}` lượt quét điểm danh (Train `{fraud_m['split']['train_rows']}` | Val `{fraud_m['split']['val_rows']}` | Test `{fraud_m['split']['test_rows']}`).",
        f"- **Tỷ lệ gian lận (mất cân bằng lớp thực tế):** `{_fmt_pct(ds_meta['fraud']['fraud_rate'])}`.",
        f"- **Phân bố kịch bản:** `{json.dumps(ds_meta['fraud']['scenario_counts'], ensure_ascii=False)}`.",
        "",
        "| Đặc trưng (Feature) | Ý nghĩa | Min | Mean | Std | Median | Max |",
        "| :--- | :--- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for feat, row in fraud_stats.iterrows():
        vi = FRAUD_FEATURE_LABELS_VI.get(feat, feat)
        lines.append(f"| `{feat}` | {vi} | {row['min']} | {row['mean']} | {row['std']} | {row['50%']} | {row['max']} |")

    lines += [
        "",
        "![Fraud Correlation Heatmap](fraud_correlation_heatmap.png)",
        "",
        "---",
        "",
        "## 2. Báo Cáo Đánh Giá & So Sánh Mô Hình (Model Evaluation Report)",
        "",
        "### 2.1. Mô hình 1: Dự báo sớm Nguy cơ Cấm thi (Test Set & 5-Fold Group CV)",
        f"*Thời gian huấn luyện toàn bộ 3 thuật toán + Calibration + SHAP:* **`{risk_m['training_seconds']} giây`** (CPU).",
        "",
        "| Mô hình | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | 5-Fold CV F1 | 5-Fold CV AUC |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: |",
    ]
    for r in risk_m["comparison"]:
        lines.append(
            f"| {r['model']} | {r['accuracy']:.4f} | {r['precision']:.4f} | {r['recall']:.4f} | "
            f"**{r['f1_score']:.4f}** | **{r['roc_auc']:.4f}** | {r['pr_auc']:.4f} | "
            f"{r['cv_f1_mean']:.4f} ± {r['cv_f1_std']:.4f} | {r['cv_auc_mean']:.4f} ± {r['cv_auc_std']:.4f} |"
        )

    lines += [
        "",
        f"**Mô hình được chọn đưa vào Production:** `{risk_m['selected_model']}` (kết hợp `TreeExplainer` của SHAP để giải thích từng sinh viên).",
        "",
        "![Risk Model Comparison](risk_model_comparison.png)",
        "![Risk Confusion Matrix](risk_confusion_matrix.png)",
        "![Risk ROC Curve](risk_roc_curve.png)",
        "![Risk SHAP Summary](risk_shap_summary.png)",
        "",
        "### 2.2. Mô hình 2: Phát hiện Gian lận Điểm danh (Test Set & 5-Fold Group CV)",
        f"*Thời gian huấn luyện toàn bộ 4 mô hình:* **`{fraud_m['training_seconds']} giây`** (CPU).",
        "",
        "| Mô hình | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | 5-Fold CV F1 |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |",
    ]
    for r in fraud_m["comparison"]:
        lines.append(
            f"| {r['model']} | {r['accuracy']:.4f} | {r['precision']:.4f} | {r['recall']:.4f} | "
            f"**{r['f1_score']:.4f}** | **{r['roc_auc']:.4f}** | **{r['pr_auc']:.4f}** | "
            f"{r['cv_f1_mean']:.4f} ± {r['cv_f1_std']:.4f} |"
        )

    lines += [
        "",
        "**Tỷ lệ phát hiện theo từng kịch bản gian lận trên tập Test (Hybrid Ensemble):**",
        "",
        "| Kịch bản gian lận | Số mẫu Test | Recall @ ngưỡng 0.40 (`SUSPICIOUS`) | Recall @ ngưỡng 0.50 |",
        "| :--- | ---: | ---: | ---: |",
    ]
    for sc, info in fraud_m["scenario_recall"].items():
        lines.append(f"| `{sc}` | {info['count']} | {_fmt_pct(info['recall_at_0_40'])} | {_fmt_pct(info['recall_at_0_50'])} |")

    lines += [
        "",
        "![Fraud Model Comparison](fraud_model_comparison.png)",
        "![Fraud Confusion Matrix](fraud_confusion_matrix.png)",
        "![Fraud PR Curve](fraud_pr_curve.png)",
        "",
        "---",
        "",
        "## 3. Báo Cáo Độ Tin Cậy & Hiệu Chỉnh Xác Suất (Reliability & Calibration Report)",
        "",
        "### 3.1. Chỉ số Hiệu chỉnh Xác suất (Brier Score & ECE)",
        "- **Brier Score** (càng gần `0` càng tốt): đo sai số bình phương trung bình giữa xác suất dự đoán và nhãn thực tế.",
        "- **ECE — Expected Calibration Error** (càng gần `0` càng tốt, dưới `0.05` là hiệu chỉnh tốt): đo độ lệch trung bình giữa độ tự tin của mô hình và tần suất xảy ra thật.",
        "",
        "| Mô hình Production | Brier Score | ECE | Đánh giá độ hiệu chỉnh |",
        "| :--- | ---: | ---: | :--- |",
        f"| Mô hình 1: `{risk_m['selected_model']}` | `{risk_m['best_metrics']['brier_score']:.4f}` | `{risk_m['best_metrics']['ece']:.4f}` | Xác suất dự báo bám sát xác suất thực nghiệm (Platt/Sigmoid Calibrated) |",
        f"| Mô hình 2: `{fraud_m['selected_model']}` | `{fraud_m['best_metrics']['brier_score']:.4f}` | `{fraud_m['best_metrics']['ece']:.4f}` | Phù hợp xếp hạng mức độ nghi vấn (`NORMAL` / `SUSPICIOUS` / `HIGH_RISK`) |",
        "",
        "![Risk Calibration Curve](risk_calibration_curve.png)",
        "![Fraud Calibration Curve](fraud_calibration_curve.png)",
        "",
        "### 3.2. Phân tích Ngưỡng Quyết định (Threshold Analysis)",
        "",
        "**Mô hình 1 — Dự báo sớm nguy cơ cấm thi:**",
        "",
        "| Ngưỡng (Threshold) | Precision | Recall | F1-Score | Tỷ lệ cảnh báo | TP | FP | FN | TN |",
        "| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for t in risk_m["threshold_analysis"]:
        lines.append(
            f"| {t['threshold']:.2f} | {t['precision']:.4f} | {t['recall']:.4f} | {t['f1_score']:.4f} | "
            f"{_fmt_pct(t['alert_rate'])} | {t['tp']} | {t['fp']} | {t['fn']} | {t['tn']} |"
        )

    lines += [
        "",
        "**Mô hình 2 — Phát hiện gian lận điểm danh:**",
        "",
        "| Ngưỡng (Threshold) | Precision | Recall | F1-Score | Tỷ lệ gắn cờ | TP | FP | FN | TN |",
        "| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for t in fraud_m["threshold_analysis"]:
        lines.append(
            f"| {t['threshold']:.2f} | {t['precision']:.4f} | {t['recall']:.4f} | {t['f1_score']:.4f} | "
            f"{_fmt_pct(t['alert_rate'])} | {t['tp']} | {t['fp']} | {t['fn']} | {t['tn']} |"
        )

    lines += [
        "",
        "### 3.3. Gắn nhãn Độ tin cậy theo Ngữ cảnh (`confidence_level`) & Cơ chế Human-in-the-loop",
        "- **Dự báo cấm thi:** Nếu lớp mới học `< 3` buổi → gán `confidence_level = LOW` (dữ liệu lịch sử còn ít); từ `3–5` buổi → `MEDIUM`; từ `>= 6` buổi → `HIGH`.",
        "- **Phát hiện gian lận:** Nếu thiết bị tắt GPS (`has_gps = 0`) hoặc phiên có `< 3` sinh viên quét (chưa đủ tạo tâm cụm GPS) → gán `confidence_level = MEDIUM` và ghi chú rõ.",
        "- **Nguyên tắc Human-in-the-loop:** AI chỉ đóng vai trò **cảnh báo sớm và gợi ý hậu kiểm**, tuyệt đối không tự động cấm thi hoặc tự động từ chối điểm danh của sinh viên mà không có xác nhận từ Giảng viên.",
        "",
        "---",
        "",
        "## 4. Năng Lực & Phạm Vi Hoạt Động của Mô Hình (Model Card)",
        "",
        "### Những gì Mô hình 1 (Early Exam-Ban Risk) làm được",
        "1. Dự báo xác suất bị cấm thi cuối kỳ ngay từ buổi 3–10 (trước khi sinh viên chạm ngưỡng vắng 20%).",
        "2. Phân loại 3 mức cảnh báo: `LOW` (< 40%), `MEDIUM` (40%–69%), `HIGH` ($\\ge 70\\%$).",
        "3. Tự động giải thích **Top 3 nguyên nhân bằng tiếng Việt** dựa trên giá trị **SHAP** cho từng sinh viên cụ thể.",
        "4. Tích hợp trực tiếp vào màn hình Quản lý sinh viên lớp, Báo cáo chuyên cần và Dashboard sinh viên.",
        "",
        "### Những gì Mô hình 2 (Attendance Fraud Detection) làm được",
        "1. Chấm điểm nghi vấn gian lận (`0.00 – 1.00`) theo thời gian thực ngay lúc sinh viên quét QR/nhập PIN (< 50ms).",
        "2. Phát hiện đồng thời 4 dạng gian lận phổ biến (*Fake GPS lệch cụm lớp*, *dùng chung thiết bị điểm danh hộ*, *nhờ máy khác / gửi PIN qua chat*, *di chuyển bất khả thi*) và bất thường mới nhờ kết hợp `Isolation Forest`.",
        "3. Trả về danh sách lý do cụ thể bằng tiếng Việt để Giảng viên hậu kiểm và duyệt lại trạng thái (`VERIFIED` / `REJECTED`).",
        "",
        "### Giới hạn & Hướng phát triển",
        "- Mô hình hiện tại khởi tạo từ dữ liệu mô phỏng có cấu trúc; độ chính xác thực tế sẽ tiếp tục cải thiện khi retrain trên dữ liệu thật của trường sau 1 học kỳ vận hành.",
        "- Khi sinh viên đi trễ có lý do chính đáng hoặc mượn điện thoại bạn do hết pin, hệ thống có thể phát sinh cảnh báo nhẹ (`SUSPICIOUS`) — do đó luôn cần Giảng viên đối chiếu thực tế.",
    ]

    out_path = REPORTS_DIR / "AI_MODEL_REPORT.md"
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[Report] Generated {out_path}")
    return out_path


if __name__ == "__main__":
    build_report()
