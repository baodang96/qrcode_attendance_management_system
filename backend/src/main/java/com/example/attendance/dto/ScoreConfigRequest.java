package com.example.attendance.dto;

import jakarta.validation.constraints.NotNull;

/**
 * DTO chứa dữ liệu yêu cầu thiết lập hoặc cập nhật cấu hình tính điểm chuyên cần cho một lớp học phần,
 * bao gồm trạng thái bật/tắt, thang điểm gốc và mức điểm trừ khi vắng hoặc đi trễ.
 * Tác giả: baodang96
 */
public class ScoreConfigRequest {

    // Cờ bật hoặc tắt tính năng tự động tính điểm chuyên cần cho lớp học phần (bắt buộc khác null)
    @NotNull
    private Boolean enabled;

    // Điểm chuyên cần khởi đầu mặc định của mỗi sinh viên (mặc định là 10.0 điểm)
    private Double defaultScore = 10.0;
    // Số điểm bị trừ cho mỗi buổi sinh viên vắng mặt không phép (mặc định là 1.0 điểm)
    private Double absentPenalty = 1.0;
    // Số điểm bị trừ cho mỗi buổi sinh viên điểm danh muộn / đi trễ (mặc định là 0.5 điểm)
    private Double latePenalty = 0.5;

    /**
     * Khởi tạo đối tượng ScoreConfigRequest mặc định không tham số với các mức điểm mặc định.
     * Tác giả: baodang96
     */
    public ScoreConfigRequest() {}

    /**
     * Lấy trạng thái bật/tắt của cấu hình tính điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về giá trị Boolean enabled.
     * Tác giả: baodang96
     */
    public Boolean getEnabled() { return enabled; }

    /**
     * Thiết lập trạng thái bật/tắt cho cấu hình tính điểm chuyên cần.
     * Nhận tham số đầu vào enabled kiểu Boolean và gán cho thuộc tính enabled.
     * Tác giả: baodang96
     */
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    /**
     * Lấy mức điểm chuyên cần khởi đầu mặc định.
     * Không nhận tham số đầu vào, trả về giá trị Double defaultScore.
     * Tác giả: baodang96
     */
    public Double getDefaultScore() { return defaultScore; }

    /**
     * Thiết lập mức điểm chuyên cần khởi đầu mặc định.
     * Nhận tham số đầu vào defaultScore kiểu Double và gán cho thuộc tính defaultScore.
     * Tác giả: baodang96
     */
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    /**
     * Lấy mức điểm bị trừ cho mỗi lần sinh viên vắng mặt.
     * Không nhận tham số đầu vào, trả về giá trị Double absentPenalty.
     * Tác giả: baodang96
     */
    public Double getAbsentPenalty() { return absentPenalty; }

    /**
     * Thiết lập mức điểm bị trừ cho mỗi lần sinh viên vắng mặt.
     * Nhận tham số đầu vào absentPenalty kiểu Double và gán cho thuộc tính absentPenalty.
     * Tác giả: baodang96
     */
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    /**
     * Lấy mức điểm bị trừ cho mỗi lần sinh viên đi học trễ.
     * Không nhận tham số đầu vào, trả về giá trị Double latePenalty.
     * Tác giả: baodang96
     */
    public Double getLatePenalty() { return latePenalty; }

    /**
     * Thiết lập mức điểm bị trừ cho mỗi lần sinh viên đi học trễ.
     * Nhận tham số đầu vào latePenalty kiểu Double và gán cho thuộc tính latePenalty.
     * Tác giả: baodang96
     */
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }
}
