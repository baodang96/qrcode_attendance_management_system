-- Xóa các bảng nếu đã tồn tại để chạy lại từ đầu
DROP TABLE IF EXISTS attendance_records CASCADE;
DROP TABLE IF EXISTS class_sessions CASCADE;
DROP TABLE IF EXISTS student_enrollments CASCADE;
DROP TABLE IF EXISTS class_groups CASCADE;
DROP TABLE IF EXISTS courses CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Tạo bảng users
CREATE TABLE users (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tạo bảng courses
CREATE TABLE courses (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    semester VARCHAR(50) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tạo bảng class_groups
CREATE TABLE class_groups (
    id VARCHAR(36) PRIMARY KEY,
    course_id VARCHAR(36) NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    lecturer_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tạo bảng student_enrollments
CREATE TABLE student_enrollments (
    id VARCHAR(36) PRIMARY KEY,
    class_group_id VARCHAR(36) NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(class_group_id, student_id)
);

-- 5. Tạo bảng class_sessions
CREATE TABLE class_sessions (
    id VARCHAR(36) PRIMARY KEY,
    class_group_id VARCHAR(36) NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
    lecturer_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    qr_token VARCHAR(255) NOT NULL UNIQUE,
    qr_expires_at TIMESTAMP NOT NULL,
    status VARCHAR(50) NOT NULL
);

-- 6. Tạo bảng attendance_records
CREATE TABLE attendance_records (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scanned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verification_status VARCHAR(50) NOT NULL,
    UNIQUE(session_id, student_id)
);

-- ====================================================================================================
-- THÊM DỮ LIỆU MẪU (SEED DATA)
-- ====================================================================================================

-- Thêm Users
-- Mật khẩu mặc định:
-- admin123    -> $2a$10$CFL87OAzDniC3/xu2Yr3CeG..1W8xBU0HZ6MlEJ6mzhywnBuQ7Uqi
-- lecturer123 -> $2a$10$jDLiTZPIPJlKugf2KfnFSe3G57umpvjGUbpb1JjnyQsmbQnWgGI3y
-- student123  -> $2a$10$RtZFGsLUfneefX/IvAxu2uQYIxM.Q2ZOQzJ7jFPAHfapVlMiAsdAe
INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES
('e22fb5d2-0e3a-4f4f-b673-9a3d43d52361', 'Admin User', 'admin@attendance.com', '$2a$10$CFL87OAzDniC3/xu2Yr3CeG..1W8xBU0HZ6MlEJ6mzhywnBuQ7Uqi', 'ADMIN', CURRENT_TIMESTAMP),
('f47ac10b-58cc-4372-a567-0e02b2c3d479', 'Dr. Nguyen Van A', 'lecturer@attendance.com', '$2a$10$jDLiTZPIPJlKugf2KfnFSe3G57umpvjGUbpb1JjnyQsmbQnWgGI3y', 'LECTURER', CURRENT_TIMESTAMP),
('550e8400-e29b-41d4-a716-446655440000', 'Tran Thi B', 'student1@attendance.com', '$2a$10$RtZFGsLUfneefX/IvAxu2uQYIxM.Q2ZOQzJ7jFPAHfapVlMiAsdAe', 'STUDENT', CURRENT_TIMESTAMP),
('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'Le Van C', 'student2@attendance.com', '$2a$10$RtZFGsLUfneefX/IvAxu2uQYIxM.Q2ZOQzJ7jFPAHfapVlMiAsdAe', 'STUDENT', CURRENT_TIMESTAMP),
('6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'Pham Thi D', 'student3@attendance.com', '$2a$10$RtZFGsLUfneefX/IvAxu2uQYIxM.Q2ZOQzJ7jFPAHfapVlMiAsdAe', 'STUDENT', CURRENT_TIMESTAMP);

-- Thêm Courses
INSERT INTO courses (id, name, code, semester, created_at) VALUES
('6ba7b812-9dad-11d1-80b4-00c04fd430c8', 'Introduction to Computer Science', 'CS101', '2026-HK1', CURRENT_TIMESTAMP);

-- Thêm Class Groups
INSERT INTO class_groups (id, course_id, name, lecturer_id, created_at) VALUES
('6ba7b813-9dad-11d1-80b4-00c04fd430c8', '6ba7b812-9dad-11d1-80b4-00c04fd430c8', 'CS101-Group01', 'f47ac10b-58cc-4372-a567-0e02b2c3d479', CURRENT_TIMESTAMP);

-- Thêm Student Enrollments
INSERT INTO student_enrollments (id, class_group_id, student_id, enrolled_at) VALUES
('6ba7b814-9dad-11d1-80b4-00c04fd430c8', '6ba7b813-9dad-11d1-80b4-00c04fd430c8', '550e8400-e29b-41d4-a716-446655440000', CURRENT_TIMESTAMP),
('6ba7b815-9dad-11d1-80b4-00c04fd430c8', '6ba7b813-9dad-11d1-80b4-00c04fd430c8', '6ba7b810-9dad-11d1-80b4-00c04fd430c8', CURRENT_TIMESTAMP),
('6ba7b816-9dad-11d1-80b4-00c04fd430c8', '6ba7b813-9dad-11d1-80b4-00c04fd430c8', '6ba7b811-9dad-11d1-80b4-00c04fd430c8', CURRENT_TIMESTAMP);
