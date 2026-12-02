package com.example.attendance.entity;

/**
 * Enum định nghĩa các vai trò phân quyền của người dùng trong hệ thống điểm danh QR Code.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
public enum Role {
    // Giá trị đại diện cho vai trò Quản trị viên hệ thống (có toàn quyền quản lý dữ liệu và cấu hình)
    ADMIN,

    // Giá trị đại diện cho vai trò Giảng viên (quản lý lớp học phần, tạo phiên điểm danh QR và theo dõi chuyên cần)
    LECTURER,

    // Giá trị đại diện cho vai trò Sinh viên (quét mã QR điểm danh và tra cứu lịch sử chuyên cần cá nhân)
    STUDENT
}
