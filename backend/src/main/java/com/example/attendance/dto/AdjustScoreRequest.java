package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * DTO nhận dữ liệu yêu cầu điều chỉnh điểm chuyên cần thủ công của sinh viên trong buổi học.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AdjustScoreRequest {

    // Biến lưu số điểm chuyên cần mới cần cập nhật cho sinh viên (bắt buộc không được để null)
    @NotNull
    private Double score;

    // Biến lưu lý do giảng viên thực hiện điều chỉnh điểm (bắt buộc không được để trống)
    @NotBlank(message = "Lý do điều chỉnh điểm là bắt buộc")
    private String reason;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế tuần tự hóa/giải tuần tự hóa JSON của Jackson.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AdjustScoreRequest() {}

    /**
     * Phương thức lấy giá trị điểm số chuyên cần cần điều chỉnh.
     * Hoạt động: Không nhận tham số đầu vào, trả về trực tiếp giá trị thuộc tính score hiện tại của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getScore() { return score; }

    /**
     * Phương thức cập nhật giá trị điểm số chuyên cần cần điều chỉnh.
     * Hoạt động: Nhận tham số đầu vào score kiểu Double và gán trực tiếp vào thuộc tính score của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setScore(Double score) { this.score = score; }

    /**
     * Phương thức lấy lý do điều chỉnh điểm chuyên cần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi văn bản lưu trong thuộc tính reason của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getReason() { return reason; }

    /**
     * Phương thức thiết lập lý do điều chỉnh điểm chuyên cần.
     * Hoạt động: Nhận tham số đầu vào reason kiểu String và gán vào thuộc tính reason của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setReason(String reason) { this.reason = reason; }
}
