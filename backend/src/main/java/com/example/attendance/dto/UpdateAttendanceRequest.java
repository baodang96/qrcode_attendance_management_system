package com.example.attendance.dto;

/**
 * DTO chứa dữ liệu yêu cầu giảng viên hoặc quản trị viên cập nhật thủ công trạng thái xác minh điểm danh
 * và ghi chú kèm theo cho một bản ghi điểm danh của sinh viên.
 * Tác giả: baodang96
 */
public class UpdateAttendanceRequest {
    // Trạng thái xác minh điểm danh mới cần cập nhật (ví dụ: VERIFIED, REJECTED, PRESENT, ABSENT, LATE, EXCUSED)
    private String verificationStatus;
    // Ghi chú giải trình hoặc lý do điều chỉnh trạng thái điểm danh của giảng viên
    private String note;

    /**
     * Khởi tạo đối tượng UpdateAttendanceRequest mặc định không tham số.
     * Tác giả: baodang96
     */
    public UpdateAttendanceRequest() {}

    /**
     * Lấy trạng thái xác minh điểm danh cần cập nhật.
     * Không nhận tham số đầu vào, trả về chuỗi verificationStatus.
     * Tác giả: baodang96
     */
    public String getVerificationStatus() { return verificationStatus; }

    /**
     * Thiết lập trạng thái xác minh điểm danh cần cập nhật.
     * Nhận tham số đầu vào verificationStatus và gán cho thuộc tính verificationStatus.
     * Tác giả: baodang96
     */
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    /**
     * Lấy nội dung ghi chú đính kèm khi cập nhật bản ghi điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi note.
     * Tác giả: baodang96
     */
    public String getNote() { return note; }

    /**
     * Cập nhật nội dung ghi chú đính kèm cho bản ghi điểm danh.
     * Nhận tham số đầu vào note và gán cho thuộc tính note.
     * Tác giả: baodang96
     */
    public void setNote(String note) { this.note = note; }
}
