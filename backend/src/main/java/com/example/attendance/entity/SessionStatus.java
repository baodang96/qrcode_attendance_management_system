package com.example.attendance.entity;

/**
 * Enum định nghĩa các trạng thái vòng đời của một phiên điểm danh (AttendanceSession).
 * Tác giả: baodang96
 *
 * @author baodang96
 */
public enum SessionStatus {
    // Trạng thái phiên điểm danh đang mở và hoạt động, cho phép sinh viên quét mã QR để điểm danh
    ACTIVE,

    // Trạng thái phiên điểm danh đã hết thời hạn hiệu lực tự động theo thời gian cấu hình
    EXPIRED,

    // Trạng thái phiên điểm danh đã được giảng viên hoặc hệ thống đóng lại hoàn tất
    CLOSED,

    // Trạng thái phiên điểm danh được giảng viên mở lại sau khi đã đóng hoặc hết hạn để bổ sung điểm danh
    REOPENED
}
