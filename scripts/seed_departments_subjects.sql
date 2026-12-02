-- ====================================================================================================
-- SCRIPT THÊM DỮ LIỆU MẪU KHOA VÀ MÔN HỌC (PostgreSQL)
-- Mục đích: Thêm môn học cho Khoa Điện Tử Viễn Thông (DTVT) và tạo thêm một số khoa kèm môn học để kiểm thử
-- An toàn khi chạy nhiều lần (idempotent với ON CONFLICT DO NOTHING)
-- ====================================================================================================

BEGIN;

-- Đồng bộ lại sequence tự tăng cho departments và subjects (tránh lỗi trùng khóa chính nếu dữ liệu cũ chèn ID tường minh)
SELECT setval(pg_get_serial_sequence('departments', 'id'), COALESCE((SELECT MAX(id) FROM departments), 0));
SELECT setval(pg_get_serial_sequence('subjects', 'id'), COALESCE((SELECT MAX(id) FROM subjects), 0));

-- 1. Đảm bảo Khoa DTVT tồn tại và tạo thêm 3 khoa mới
INSERT INTO departments (code, name, status, created_at, updated_at)
VALUES
    ('DTVT', 'Khoa Điện Tử Viễn Thông', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('QTKD', 'Khoa Quản Trị Kinh Doanh', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('CK',   'Khoa Công Nghệ Cơ Khí',   TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('NN',   'Khoa Ngoại Ngữ',           TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (code) DO NOTHING;

-- 2. Thêm các môn học cho Khoa Điện Tử Viễn Thông (DTVT)
INSERT INTO subjects (code, name, credits, department_id, status, created_at, updated_at)
SELECT v.code, v.name, v.credits, d.id, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
    ('ET201', 'Mạch Điện Tử Cơ Bản',            3),
    ('ET202', 'Xử Lý Tín Hiệu Số (DSP)',        3),
    ('ET203', 'Kỹ Thuật Vi Xử Lý & Vi Điều Khiển', 3),
    ('ET204', 'Hệ Thống Thông Tin Di Động',      3),
    ('ET205', 'Kỹ Thuật Truyền Dẫn Số',         3)
) AS v(code, name, credits)
JOIN departments d ON d.code = 'DTVT'
ON CONFLICT (code) DO NOTHING;

-- 3. Thêm các môn học cho Khoa Quản Trị Kinh Doanh (QTKD)
INSERT INTO subjects (code, name, credits, department_id, status, created_at, updated_at)
SELECT v.code, v.name, v.credits, d.id, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
    ('BA201', 'Quản Trị Học',                   3),
    ('BA202', 'Marketing Căn Bản',              3),
    ('BA203', 'Quản Trị Nguồn Nhân Lực',        3),
    ('BA204', 'Tài Chính Doanh Nghiệp',         3),
    ('BA205', 'Quản Trị Chuỗi Cung Ứng',        3)
) AS v(code, name, credits)
JOIN departments d ON d.code = 'QTKD'
ON CONFLICT (code) DO NOTHING;

-- 4. Thêm các môn học cho Khoa Công Nghệ Cơ Khí (CK)
INSERT INTO subjects (code, name, credits, department_id, status, created_at, updated_at)
SELECT v.code, v.name, v.credits, d.id, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
    ('ME201', 'Cơ Lý Thuyết',                   3),
    ('ME202', 'Sức Bền Vật Liệu',               3),
    ('ME203', 'Vẽ Kỹ Thuật & AutoCAD',          3),
    ('ME204', 'Công Nghệ Chế Tạo Máy',          3)
) AS v(code, name, credits)
JOIN departments d ON d.code = 'CK'
ON CONFLICT (code) DO NOTHING;

-- 5. Thêm các môn học cho Khoa Ngoại Ngữ (NN)
INSERT INTO subjects (code, name, credits, department_id, status, created_at, updated_at)
SELECT v.code, v.name, v.credits, d.id, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
    ('EN201', 'Tiếng Anh Thương Mại 1',         3),
    ('EN202', 'Kỹ Năng Biên - Phiên Dịch',      3),
    ('EN203', 'Ngữ Âm & Âm Vị Học Tiếng Anh',   3),
    ('EN204', 'Văn Hóa Anh - Mỹ',               2)
) AS v(code, name, credits)
JOIN departments d ON d.code = 'NN'
ON CONFLICT (code) DO NOTHING;

COMMIT;

-- Kiểm tra lại kết quả sau khi chạy
SELECT d.id AS dept_id, d.code AS dept_code, d.name AS dept_name, COUNT(s.id) AS total_subjects
FROM departments d
LEFT JOIN subjects s ON s.department_id = d.id
GROUP BY d.id, d.code, d.name
ORDER BY d.id;
