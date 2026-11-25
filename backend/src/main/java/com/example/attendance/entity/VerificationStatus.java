package com.example.attendance.entity;

/**
 * Enum định nghĩa các trạng thái xác thực bản ghi điểm danh của sinh viên trong một buổi học.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
public enum VerificationStatus {
    // Trạng thái điểm danh hợp lệ đúng giờ (đã xác thực thành công)
    VERIFIED,

    // Trạng thái sinh viên điểm danh muộn hơn thời gian quy định của buổi học
    LATE,

    // Trạng thái phát hiện bản ghi quét mã bị trùng lặp trên cùng phiên hoặc thiết bị
    DUPLICATE,

    // Trạng thái lượt điểm danh bị từ chối do không thỏa mãn điều kiện bảo mật/vị trí/thiết bị
    REJECTED,

    // Trạng thái sinh viên vắng mặt có phép (đã được giảng viên hoặc hệ thống duyệt đơn xin nghỉ)
    EXCUSED,

    // Trạng thái sinh viên vắng mặt không phép trong buổi học
    ABSENT
}
