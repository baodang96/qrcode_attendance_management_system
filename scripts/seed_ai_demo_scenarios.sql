-- =============================================================================
-- Demo Seed Script phục vụ trình chiếu AI Analytics (Dự báo cấm thi + Gian lận)
-- Áp dụng cho PostgreSQL (attendancedb).
-- Kịch bản: Cập nhật một số bản ghi điểm danh mẫu gần nhất với tọa độ GPS lệch
-- cụm lớp & dùng chung thiết bị để Giảng viên bấm "Phân tích Gian lận AI" thấy
-- ngay cảnh báo SUSPICIOUS / HIGH_RISK kèm lý do tiếng Việt.
-- =============================================================================

-- 1. Giả lập 1 lượt quét lệch GPS xa tâm lớp (Fake GPS / Quét từ xa) cho bản ghi mới nhất
WITH latest_rec AS (
    SELECT id, session_id
    FROM attendance_records
    ORDER BY scanned_at DESC
    LIMIT 1
)
UPDATE attendance_records ar
SET
    latitude = COALESCE(cs.latitude, 10.8221) + 0.0016,   -- lệch ~180m
    longitude = COALESCE(cs.longitude, 106.6874) + 0.0012,
    distance_meters = 185.0,
    device_id = 'DEMO-SHARED-DEVICE-001',
    note = COALESCE(ar.note, '') || ' [PIN_FALLBACK]'
FROM latest_rec lr
JOIN class_sessions cs ON cs.id = lr.session_id
WHERE ar.id = lr.id;

-- 2. Giả lập dùng chung thiết bị trên 2 bản ghi khác gần đây (Điểm danh hộ)
WITH other_recs AS (
    SELECT id
    FROM attendance_records
    ORDER BY scanned_at DESC
    OFFSET 1
    LIMIT 2
)
UPDATE attendance_records ar
SET device_id = 'DEMO-SHARED-DEVICE-001'
FROM other_recs o
WHERE ar.id = o.id;

-- Sau khi chạy script này:
-- 1. Vào Web -> Chi tiết phiên điểm danh mới nhất -> Bấm "Phân tích Gian lận AI"
-- 2. Vào Web -> Báo cáo thống kê -> Chọn lớp -> Tab "Dự báo & Đánh giá AI"
