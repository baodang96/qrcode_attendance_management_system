package com.example.attendance.dto;

import java.time.Instant;

/**
 * DTO chứa dữ liệu phản hồi thông tin điểm số chuyên cần của sinh viên theo từng phiên điểm danh.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AttendanceScoreResponse {
    // Biến lưu mã định danh duy nhất của bản ghi điểm chuyên cần
    private String id;
    // Biến lưu mã định danh của phiên điểm danh tương ứng với điểm số này
    private String sessionId;
    // Biến lưu mã định danh của sinh viên được chấm điểm chuyên cần
    private String studentId;
    // Biến lưu họ và tên của sinh viên
    private String studentName;
    // Biến lưu địa chỉ email của sinh viên
    private String studentEmail;
    // Biến lưu số điểm chuyên cần đạt được của sinh viên trong phiên học
    private Double score;
    // Biến lưu lý do chấm điểm hoặc lý do điều chỉnh điểm chuyên cần
    private String reason;
    // Biến cờ đánh dấu điểm này có phải đã được giảng viên điều chỉnh thủ công hay không
    private Boolean isManuallyAdjusted;
    // Biến lưu tên của người (giảng viên/quản trị viên) đã thực hiện điều chỉnh điểm thủ công
    private String adjustedByName;
    // Biến lưu mốc thời gian lần cập nhật gần nhất của bản ghi điểm chuyên cần
    private Instant updatedAt;
    // Biến lưu mốc thời gian bắt đầu của phiên điểm danh tương ứng
    private Instant sessionStartedAt;
    // Biến lưu số thứ tự của buổi học/phiên điểm danh trong lớp học phần
    private Integer sessionNumber;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ tạo đối tượng và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceScoreResponse() {}

    /**
     * Phương thức lấy mã định danh của bản ghi điểm chuyên cần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi id hiện tại của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh cho bản ghi điểm chuyên cần.
     * Hoạt động: Nhận tham số id kiểu String và gán vào thuộc tính id của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(String id) { this.id = id; }

    /**
     * Phương thức lấy mã định danh của phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi sessionId hiện tại của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSessionId() { return sessionId; }

    /**
     * Phương thức thiết lập mã định danh của phiên điểm danh.
     * Hoạt động: Nhận tham số sessionId kiểu String và gán vào thuộc tính sessionId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    /**
     * Phương thức lấy mã định danh của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi studentId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentId() { return studentId; }

    /**
     * Phương thức thiết lập mã định danh của sinh viên.
     * Hoạt động: Nhận tham số studentId kiểu String và gán vào thuộc tính studentId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentId(String studentId) { this.studentId = studentId; }

    /**
     * Phương thức lấy họ và tên của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi họ tên lưu trong thuộc tính studentName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentName() { return studentName; }

    /**
     * Phương thức thiết lập họ và tên của sinh viên.
     * Hoạt động: Nhận tham số studentName kiểu String và gán vào thuộc tính studentName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentName(String studentName) { this.studentName = studentName; }

    /**
     * Phương thức lấy địa chỉ email của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi email lưu trong thuộc tính studentEmail.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentEmail() { return studentEmail; }

    /**
     * Phương thức thiết lập địa chỉ email của sinh viên.
     * Hoạt động: Nhận tham số studentEmail kiểu String và gán vào thuộc tính studentEmail của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    /**
     * Phương thức lấy số điểm chuyên cần của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính score.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getScore() { return score; }

    /**
     * Phương thức thiết lập số điểm chuyên cần của sinh viên.
     * Hoạt động: Nhận tham số score kiểu Double và gán vào thuộc tính score của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setScore(Double score) { this.score = score; }

    /**
     * Phương thức lấy lý do tính điểm hoặc điều chỉnh điểm chuyên cần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi văn bản lưu trong thuộc tính reason.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getReason() { return reason; }

    /**
     * Phương thức thiết lập lý do tính điểm hoặc điều chỉnh điểm chuyên cần.
     * Hoạt động: Nhận tham số reason kiểu String và gán vào thuộc tính reason của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setReason(String reason) { this.reason = reason; }

    /**
     * Phương thức kiểm tra xem điểm số có được điều chỉnh thủ công hay không.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính isManuallyAdjusted.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getIsManuallyAdjusted() { return isManuallyAdjusted; }

    /**
     * Phương thức thiết lập trạng thái đánh dấu điều chỉnh điểm thủ công.
     * Hoạt động: Nhận tham số isManuallyAdjusted kiểu Boolean và gán vào thuộc tính isManuallyAdjusted của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setIsManuallyAdjusted(Boolean isManuallyAdjusted) { this.isManuallyAdjusted = isManuallyAdjusted; }

    /**
     * Phương thức lấy tên người thực hiện điều chỉnh điểm thủ công.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên người điều chỉnh lưu trong thuộc tính adjustedByName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getAdjustedByName() { return adjustedByName; }

    /**
     * Phương thức thiết lập tên người thực hiện điều chỉnh điểm thủ công.
     * Hoạt động: Nhận tham số adjustedByName kiểu String và gán vào thuộc tính adjustedByName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setAdjustedByName(String adjustedByName) { this.adjustedByName = adjustedByName; }

    /**
     * Phương thức lấy thời điểm cập nhật gần nhất của bản ghi điểm.
     * Hoạt động: Không nhận tham số đầu vào, trả về đối tượng Instant lưu trong thuộc tính updatedAt.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt; }

    /**
     * Phương thức thiết lập thời điểm cập nhật gần nhất cho bản ghi điểm.
     * Hoạt động: Nhận tham số updatedAt kiểu Instant và gán vào thuộc tính updatedAt của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    /**
     * Phương thức lấy thời điểm bắt đầu của phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về đối tượng Instant lưu trong thuộc tính sessionStartedAt.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getSessionStartedAt() { return sessionStartedAt; }

    /**
     * Phương thức thiết lập thời điểm bắt đầu của phiên điểm danh.
     * Hoạt động: Nhận tham số sessionStartedAt kiểu Instant và gán vào thuộc tính sessionStartedAt của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionStartedAt(Instant sessionStartedAt) { this.sessionStartedAt = sessionStartedAt; }

    /**
     * Phương thức lấy số thứ tự của buổi học/phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Integer lưu trong thuộc tính sessionNumber.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Integer getSessionNumber() { return sessionNumber; }

    /**
     * Phương thức thiết lập số thứ tự cho buổi học/phiên điểm danh.
     * Hoạt động: Nhận tham số sessionNumber kiểu Integer và gán vào thuộc tính sessionNumber của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionNumber(Integer sessionNumber) { this.sessionNumber = sessionNumber; }
}
