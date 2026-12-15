"""Shared feature definitions and Vietnamese metadata for Risk & Fraud models."""

RISK_FEATURES = [
    "progress_ratio",
    "absence_rate",
    "excused_rate",
    "max_absence_streak",
    "recent_absence_rate",
    "attendance_trend",
    "late_reopen_ratio",
    "avg_scan_delay_sec",
    "early_morning_ratio",
    "remaining_allowed_absences",
    "past_avg_attendance_rate",
    "class_avg_attendance_rate",
]

RISK_FEATURE_LABELS_VI = {
    "progress_ratio": "Tiến độ môn học",
    "absence_rate": "Tỷ lệ vắng không phép tích lũy",
    "excused_rate": "Tỷ lệ vắng có phép tích lũy",
    "max_absence_streak": "Chuỗi buổi vắng liên tiếp dài nhất",
    "recent_absence_rate": "Tỷ lệ vắng trong 3 buổi gần nhất",
    "attendance_trend": "Xu hướng tăng tỷ lệ vắng",
    "late_reopen_ratio": "Tỷ lệ điểm danh trễ (phiên mở lại)",
    "avg_scan_delay_sec": "Độ trễ quét QR trung bình (giây)",
    "early_morning_ratio": "Tỷ lệ buổi học ca sáng sớm (tiết 1–2)",
    "remaining_allowed_absences": "Số buổi được phép vắng còn lại",
    "past_avg_attendance_rate": "Tỷ lệ chuyên cần các môn trước",
    "class_avg_attendance_rate": "Tỷ lệ chuyên cần trung bình của lớp",
}

FRAUD_FEATURES = [
    "distance_to_session_m",
    "distance_to_class_centroid_m",
    "has_gps",
    "scan_delay_sec",
    "delay_zscore_in_session",
    "used_pin_fallback",
    "device_shared_student_count",
    "student_device_switch_count",
    "impossible_travel_speed_kmh",
    "is_reopened_session",
]

FRAUD_FEATURE_LABELS_VI = {
    "distance_to_session_m": "Khoảng cách tới tâm lớp (m)",
    "distance_to_class_centroid_m": "Độ lệch tới tâm cụm GPS của lớp (m)",
    "has_gps": "Có tín hiệu GPS",
    "scan_delay_sec": "Độ trễ quét mã (giây)",
    "delay_zscore_in_session": "Độ lệch chuẩn thời điểm quét so với lớp",
    "used_pin_fallback": "Điểm danh bằng mã PIN dự phòng",
    "device_shared_student_count": "Số SV dùng chung thiết bị (7 ngày)",
    "student_device_switch_count": "Số thiết bị SV đã đổi (30 ngày)",
    "impossible_travel_speed_kmh": "Vận tốc di chuyển giữa 2 phiên (km/h)",
    "is_reopened_session": "Quét trong phiên mở lại",
}
