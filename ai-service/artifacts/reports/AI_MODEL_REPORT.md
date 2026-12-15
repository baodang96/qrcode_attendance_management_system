# Báo Cáo Kỹ Thuật: Huấn Luyện, Đánh Giá & Độ Tin Cậy Mô Hình AI (`ai-service`)

*Ngày sinh báo cáo tự động:* `2026-12-15 06:30 UTC`  
*Hệ thống:* QR Code Attendance Management System (IUH)  
*Kiến trúc:* Decoupled Offline Training & Online Inference Microservice (Python FastAPI + scikit-learn + XGBoost + SHAP)

---

## 1. Báo Cáo Tập Dữ Liệu Huấn Luyện (Dataset Report)

### 1.1. Nguồn gốc & Chiến lược giải quyết Cold-Start
- Do hệ thống mới được triển khai và dữ liệu điểm danh thực tế của sinh viên chịu ràng buộc bảo mật nội bộ, tập dữ liệu huấn luyện ban đầu áp dụng phương pháp **Domain-Grounded Synthetic Dataset** mô phỏng bám sát **quy chế đào tạo tín chỉ IUH** (15 buổi/học phần, ngưỡng cảnh báo vắng $\ge 15\%$, ngưỡng cấm thi vắng $\ge 20\%$ tương đương $\ge 4$ buổi) và các tình huống gian lận thực tế (sai số GPS 5–20m, đổi thiết bị, chia sẻ mã PIN).
- Dữ liệu được cố tình bổ sung **nhiễu ngẫu nhiên (stochastic noise)** như sự kiện ốm đột xuất, đi trễ ngẫu nhiên, mượn máy hiếm gặp để mô hình phản ánh đúng thực tế thay vì đạt điểm 100% ảo.
- **Chống rò rỉ dữ liệu (Anti-Data Leakage):** Dữ liệu được chia theo tỷ lệ **70% Train / 15% Validation / 15% Test** bằng chiến lược **Group-aware Stratified Split** theo `student_id` (một sinh viên tuyệt đối không đồng thời xuất hiện ở cả tập Train và tập Test).
- Kiến trúc hỗ trợ **Retraining trực tiếp từ PostgreSQL** khi hệ thống tích lũy đủ dữ liệu vận hành thực tế sau 1–2 học kỳ.

### 1.2. Tổng quan Tập dữ liệu 1 — Dự báo sớm Nguy cơ Cấm thi
- **Quy mô:** `6000` mẫu trích xuất từ `1200` hồ sơ sinh viên tại các mốc tiến độ sớm (buổi 3 → buổi 10).
- **Phân chia:** Train `4195` mẫu (`839` SV) | Val `895` mẫu (`179` SV) | Test `910` mẫu (`182` SV).
- **Tỷ lệ nhãn dương (Bị cấm thi cuối kỳ):** `37.67%`.
- **Phân bố nhóm hành vi mô phỏng:** `{"diligent": 536, "occasional_late": 240, "busy_scattered": 178, "midterm_drop": 147, "chronic_absent": 99}`.

| Đặc trưng (Feature) | Ý nghĩa | Min | Mean | Std | Median | Max |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `progress_ratio` | Tiến độ môn học | 0.2 | 0.4337 | 0.1534 | 0.4667 | 0.6667 |
| `absence_rate` | Tỷ lệ vắng không phép tích lũy | 0.0 | 0.142 | 0.1779 | 0.1 | 1.0 |
| `excused_rate` | Tỷ lệ vắng có phép tích lũy | 0.0 | 0.0423 | 0.0865 | 0.0 | 0.6667 |
| `max_absence_streak` | Chuỗi buổi vắng liên tiếp dài nhất | 0.0 | 0.9407 | 1.0798 | 1.0 | 9.0 |
| `recent_absence_rate` | Tỷ lệ vắng trong 3 buổi gần nhất | 0.0 | 0.2029 | 0.2761 | 0.0 | 1.0 |
| `attendance_trend` | Xu hướng tăng tỷ lệ vắng | -1.0 | 0.0382 | 0.2876 | 0.0 | 1.0 |
| `late_reopen_ratio` | Tỷ lệ điểm danh trễ (phiên mở lại) | 0.0 | 0.2163 | 0.2389 | 0.1667 | 1.0 |
| `avg_scan_delay_sec` | Độ trễ quét QR trung bình (giây) | 5.0 | 123.1919 | 76.6906 | 107.755 | 394.98 |
| `early_morning_ratio` | Tỷ lệ buổi học ca sáng sớm (tiết 1–2) | 0.0 | 0.425 | 0.3867 | 0.5 | 1.0 |
| `remaining_allowed_absences` | Số buổi được phép vắng còn lại | -5.0 | 1.7728 | 1.4535 | 2.0 | 3.0 |
| `past_avg_attendance_rate` | Tỷ lệ chuyên cần các môn trước | 0.4512 | 0.8356 | 0.1057 | 0.859 | 0.9899 |
| `class_avg_attendance_rate` | Tỷ lệ chuyên cần trung bình của lớp | 0.6328 | 0.84 | 0.0671 | 0.8398 | 0.97 |

![Risk Correlation Heatmap](risk_correlation_heatmap.png)

### 1.3. Tổng quan Tập dữ liệu 2 — Phát hiện Gian lận Điểm danh
- **Quy mô:** `10000` lượt quét điểm danh (Train `6991` | Val `1435` | Test `1574`).
- **Tỷ lệ gian lận (mất cân bằng lớp thực tế):** `9.00%`.
- **Phân bố kịch bản:** `{"normal": 9100, "fake_gps_off_cluster": 250, "shared_device_proxy": 246, "pin_chat_sharing": 255, "impossible_travel": 149}`.

| Đặc trưng (Feature) | Ý nghĩa | Min | Mean | Std | Median | Max |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `distance_to_session_m` | Khoảng cách tới tâm lớp (m) | 0.0 | 24.609 | 24.3522 | 18.235 | 201.41 |
| `distance_to_class_centroid_m` | Độ lệch tới tâm cụm GPS của lớp (m) | 0.0 | 19.6359 | 25.3862 | 12.41 | 227.22 |
| `has_gps` | Có tín hiệu GPS | 0.0 | 0.8877 | 0.3158 | 1.0 | 1.0 |
| `scan_delay_sec` | Độ trễ quét mã (giây) | 3.0 | 112.3055 | 90.1734 | 82.45 | 582.2 |
| `delay_zscore_in_session` | Độ lệch chuẩn thời điểm quét so với lớp | -2.5 | 0.1244 | 1.0342 | 0.095 | 4.982 |
| `used_pin_fallback` | Điểm danh bằng mã PIN dự phòng | 0.0 | 0.1588 | 0.3655 | 0.0 | 1.0 |
| `device_shared_student_count` | Số SV dùng chung thiết bị (7 ngày) | 1.0 | 1.1799 | 0.531 | 1.0 | 5.0 |
| `student_device_switch_count` | Số thiết bị SV đã đổi (30 ngày) | 1.0 | 1.3382 | 0.6186 | 1.0 | 4.0 |
| `impossible_travel_speed_kmh` | Vận tốc di chuyển giữa 2 phiên (km/h) | 0.0 | 9.7089 | 19.3393 | 5.145 | 248.93 |
| `is_reopened_session` | Quét trong phiên mở lại | 0.0 | 0.1305 | 0.3369 | 0.0 | 1.0 |

![Fraud Correlation Heatmap](fraud_correlation_heatmap.png)

---

## 2. Báo Cáo Đánh Giá & So Sánh Mô Hình (Model Evaluation Report)

### 2.1. Mô hình 1: Dự báo sớm Nguy cơ Cấm thi (Test Set & 5-Fold Group CV)
*Thời gian huấn luyện toàn bộ 3 thuật toán + Calibration + SHAP:* **`9.69 giây`** (CPU).

| Mô hình | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | 5-Fold CV F1 | 5-Fold CV AUC |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: |
| Logistic Regression | 0.8505 | 0.7714 | 0.8609 | **0.8137** | **0.9402** | 0.9167 | 0.8180 ± 0.0296 | 0.9347 ± 0.0228 |
| Random Forest | 0.8440 | 0.7458 | 0.8928 | **0.8127** | **0.9346** | 0.9017 | 0.8268 ± 0.0237 | 0.9412 ± 0.0167 |
| XGBoost | 0.8286 | 0.7405 | 0.8435 | **0.7886** | **0.9271** | 0.8974 | 0.8095 ± 0.0309 | 0.9322 ± 0.0209 |
| XGBoost (Calibrated) | 0.8407 | 0.7874 | 0.7942 | **0.7908** | **0.9314** | 0.9061 | 0.8095 ± 0.0309 | 0.9322 ± 0.0209 |

**Mô hình được chọn đưa vào Production:** `XGBoost (Calibrated)` (kết hợp `TreeExplainer` của SHAP để giải thích từng sinh viên).

![Risk Model Comparison](risk_model_comparison.png)
![Risk Confusion Matrix](risk_confusion_matrix.png)
![Risk ROC Curve](risk_roc_curve.png)
![Risk SHAP Summary](risk_shap_summary.png)

### 2.2. Mô hình 2: Phát hiện Gian lận Điểm danh (Test Set & 5-Fold Group CV)
*Thời gian huấn luyện toàn bộ 4 mô hình:* **`9.46 giây`** (CPU).

| Mô hình | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | 5-Fold CV F1 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| Isolation Forest (Unsupervised) | 0.9066 | 0.4721 | 0.9621 | **0.6334** | **0.9828** | **0.8616** | 0.6334 ± 0.0000 |
| Random Forest | 0.9860 | 0.8767 | 0.9697 | **0.9209** | **0.9984** | **0.9837** | 0.9146 ± 0.0105 |
| XGBoost (Calibrated) | 0.9917 | 0.9685 | 0.9318 | **0.9498** | **0.9989** | **0.9892** | 0.9314 ± 0.0116 |
| Hybrid Ensemble (XGB + IForest) | 0.9911 | 0.9609 | 0.9318 | **0.9462** | **0.9985** | **0.9865** | 0.9314 ± 0.0116 |

**Tỷ lệ phát hiện theo từng kịch bản gian lận trên tập Test (Hybrid Ensemble):**

| Kịch bản gian lận | Số mẫu Test | Recall @ ngưỡng 0.40 (`SUSPICIOUS`) | Recall @ ngưỡng 0.50 |
| :--- | ---: | ---: | ---: |
| `fake_gps_off_cluster` | 34 | 94.12% | 94.12% |
| `shared_device_proxy` | 38 | 86.84% | 81.58% |
| `pin_chat_sharing` | 31 | 100.00% | 100.00% |
| `impossible_travel` | 29 | 100.00% | 100.00% |

![Fraud Model Comparison](fraud_model_comparison.png)
![Fraud Confusion Matrix](fraud_confusion_matrix.png)
![Fraud PR Curve](fraud_pr_curve.png)

---

## 3. Báo Cáo Độ Tin Cậy & Hiệu Chỉnh Xác Suất (Reliability & Calibration Report)

### 3.1. Chỉ số Hiệu chỉnh Xác suất (Brier Score & ECE)
- **Brier Score** (càng gần `0` càng tốt): đo sai số bình phương trung bình giữa xác suất dự đoán và nhãn thực tế.
- **ECE — Expected Calibration Error** (càng gần `0` càng tốt, dưới `0.05` là hiệu chỉnh tốt): đo độ lệch trung bình giữa độ tự tin của mô hình và tần suất xảy ra thật.

| Mô hình Production | Brier Score | ECE | Đánh giá độ hiệu chỉnh |
| :--- | ---: | ---: | :--- |
| Mô hình 1: `XGBoost (Calibrated)` | `0.1018` | `0.0601` | Xác suất dự báo bám sát xác suất thực nghiệm (Platt/Sigmoid Calibrated) |
| Mô hình 2: `Hybrid Ensemble (XGBoost + Isolation Forest)` | `0.0104` | `0.0469` | Phù hợp xếp hạng mức độ nghi vấn (`NORMAL` / `SUSPICIOUS` / `HIGH_RISK`) |

![Risk Calibration Curve](risk_calibration_curve.png)
![Fraud Calibration Curve](fraud_calibration_curve.png)

### 3.2. Phân tích Ngưỡng Quyết định (Threshold Analysis)

**Mô hình 1 — Dự báo sớm nguy cơ cấm thi:**

| Ngưỡng (Threshold) | Precision | Recall | F1-Score | Tỷ lệ cảnh báo | TP | FP | FN | TN |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.30 | 0.6886 | 0.8783 | 0.7720 | 48.35% | 303 | 137 | 42 | 428 |
| 0.40 | 0.7393 | 0.8551 | 0.7930 | 43.85% | 295 | 104 | 50 | 461 |
| 0.50 | 0.7874 | 0.7942 | 0.7908 | 38.24% | 274 | 74 | 71 | 491 |
| 0.60 | 0.8709 | 0.7623 | 0.8130 | 33.19% | 263 | 39 | 82 | 526 |
| 0.70 | 0.8996 | 0.6754 | 0.7715 | 28.46% | 233 | 26 | 112 | 539 |

**Mô hình 2 — Phát hiện gian lận điểm danh:**

| Ngưỡng (Threshold) | Precision | Recall | F1-Score | Tỷ lệ gắn cờ | TP | FP | FN | TN |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.30 | 0.9130 | 0.9545 | 0.9333 | 8.77% | 126 | 12 | 6 | 1430 |
| 0.40 | 0.9542 | 0.9470 | 0.9506 | 8.32% | 125 | 6 | 7 | 1436 |
| 0.50 | 0.9609 | 0.9318 | 0.9462 | 8.13% | 123 | 5 | 9 | 1437 |
| 0.60 | 0.9754 | 0.9015 | 0.9370 | 7.75% | 119 | 3 | 13 | 1439 |
| 0.70 | 0.9744 | 0.8636 | 0.9157 | 7.43% | 114 | 3 | 18 | 1439 |

### 3.3. Gắn nhãn Độ tin cậy theo Ngữ cảnh (`confidence_level`) & Cơ chế Human-in-the-loop
- **Dự báo cấm thi:** Nếu lớp mới học `< 3` buổi → gán `confidence_level = LOW` (dữ liệu lịch sử còn ít); từ `3–5` buổi → `MEDIUM`; từ `>= 6` buổi → `HIGH`.
- **Phát hiện gian lận:** Nếu thiết bị tắt GPS (`has_gps = 0`) hoặc phiên có `< 3` sinh viên quét (chưa đủ tạo tâm cụm GPS) → gán `confidence_level = MEDIUM` và ghi chú rõ.
- **Nguyên tắc Human-in-the-loop:** AI chỉ đóng vai trò **cảnh báo sớm và gợi ý hậu kiểm**, tuyệt đối không tự động cấm thi hoặc tự động từ chối điểm danh của sinh viên mà không có xác nhận từ Giảng viên.

---

## 4. Năng Lực & Phạm Vi Hoạt Động của Mô Hình (Model Card)

### Những gì Mô hình 1 (Early Exam-Ban Risk) làm được
1. Dự báo xác suất bị cấm thi cuối kỳ ngay từ buổi 3–10 (trước khi sinh viên chạm ngưỡng vắng 20%).
2. Phân loại 3 mức cảnh báo: `LOW` (< 40%), `MEDIUM` (40%–69%), `HIGH` ($\ge 70\%$).
3. Tự động giải thích **Top 3 nguyên nhân bằng tiếng Việt** dựa trên giá trị **SHAP** cho từng sinh viên cụ thể.
4. Tích hợp trực tiếp vào màn hình Quản lý sinh viên lớp, Báo cáo chuyên cần và Dashboard sinh viên.

### Những gì Mô hình 2 (Attendance Fraud Detection) làm được
1. Chấm điểm nghi vấn gian lận (`0.00 – 1.00`) theo thời gian thực ngay lúc sinh viên quét QR/nhập PIN (< 50ms).
2. Phát hiện đồng thời 4 dạng gian lận phổ biến (*Fake GPS lệch cụm lớp*, *dùng chung thiết bị điểm danh hộ*, *nhờ máy khác / gửi PIN qua chat*, *di chuyển bất khả thi*) và bất thường mới nhờ kết hợp `Isolation Forest`.
3. Trả về danh sách lý do cụ thể bằng tiếng Việt để Giảng viên hậu kiểm và duyệt lại trạng thái (`VERIFIED` / `REJECTED`).

### Giới hạn & Hướng phát triển
- Mô hình hiện tại khởi tạo từ dữ liệu mô phỏng có cấu trúc; độ chính xác thực tế sẽ tiếp tục cải thiện khi retrain trên dữ liệu thật của trường sau 1 học kỳ vận hành.
- Khi sinh viên đi trễ có lý do chính đáng hoặc mượn điện thoại bạn do hết pin, hệ thống có thể phát sinh cảnh báo nhẹ (`SUSPICIOUS`) — do đó luôn cần Giảng viên đối chiếu thực tế.
