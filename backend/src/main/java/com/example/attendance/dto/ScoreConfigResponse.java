package com.example.attendance.dto;

/**
 * DTO chứa thông tin phản hồi về cấu hình tính điểm chuyên cần hiện tại của một lớp học phần,
 * trả về cho client để hiển thị hoặc đồng bộ thiết lập điểm chuyên cần.
 * Tác giả: baodang96
 */
public class ScoreConfigResponse {
    // Mã định danh duy nhất của bản ghi cấu hình điểm chuyên cần
    private String id;
    // Mã định danh của lớp học phần áp dụng cấu hình điểm chuyên cần này
    private String classGroupId;
    // Trạng thái bật hoặc tắt tính năng chấm điểm chuyên cần tự động (true: đang bật, false: đang tắt)
    private Boolean enabled;
    // Điểm chuyên cần gốc ban đầu của mỗi sinh viên trong lớp học phần
    private Double defaultScore;
    // Số điểm bị trừ tương ứng với mỗi buổi sinh viên vắng mặt không phép
    private Double absentPenalty;
    // Số điểm bị trừ tương ứng với mỗi buổi sinh viên đi học trễ
    private Double latePenalty;

    /**
     * Khởi tạo đối tượng ScoreConfigResponse mặc định không tham số.
     * Tác giả: baodang96
     */
    public ScoreConfigResponse() {}

    /**
     * Lấy mã định danh của cấu hình điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về chuỗi id.
     * Tác giả: baodang96
     */
    public String getId() { return id; }

    /**
     * Thiết lập mã định danh cho cấu hình điểm chuyên cần.
     * Nhận tham số đầu vào id và gán cho thuộc tính id.
     * Tác giả: baodang96
     */
    public void setId(String id) { this.id = id; }

    /**
     * Lấy mã định danh của lớp học phần áp dụng cấu hình điểm.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupId.
     * Tác giả: baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Thiết lập mã định danh lớp học phần áp dụng cấu hình điểm.
     * Nhận tham số đầu vào classGroupId và gán cho thuộc tính classGroupId.
     * Tác giả: baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Lấy trạng thái kích hoạt của cấu hình tính điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về giá trị Boolean enabled.
     * Tác giả: baodang96
     */
    public Boolean getEnabled() { return enabled; }

    /**
     * Cập nhật trạng thái kích hoạt cho cấu hình tính điểm chuyên cần.
     * Nhận tham số đầu vào enabled kiểu Boolean và gán cho thuộc tính enabled.
     * Tác giả: baodang96
     */
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    /**
     * Lấy điểm chuyên cần mặc định khởi đầu của sinh viên.
     * Không nhận tham số đầu vào, trả về giá trị Double defaultScore.
     * Tác giả: baodang96
     */
    public Double getDefaultScore() { return defaultScore; }

    /**
     * Thiết lập điểm chuyên cần mặc định khởi đầu cho sinh viên.
     * Nhận tham số đầu vào defaultScore kiểu Double và gán cho thuộc tính defaultScore.
     * Tác giả: baodang96
     */
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    /**
     * Lấy mức điểm phạt trừ cho mỗi buổi vắng mặt.
     * Không nhận tham số đầu vào, trả về giá trị Double absentPenalty.
     * Tác giả: baodang96
     */
    public Double getAbsentPenalty() { return absentPenalty; }

    /**
     * Thiết lập mức điểm phạt trừ cho mỗi buổi vắng mặt.
     * Nhận tham số đầu vào absentPenalty kiểu Double và gán cho thuộc tính absentPenalty.
     * Tác giả: baodang96
     */
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    /**
     * Lấy mức điểm phạt trừ cho mỗi buổi đi trễ.
     * Không nhận tham số đầu vào, trả về giá trị Double latePenalty.
     * Tác giả: baodang96
     */
    public Double getLatePenalty() { return latePenalty; }

    /**
     * Thiết lập mức điểm phạt trừ cho mỗi buổi đi trễ.
     * Nhận tham số đầu vào latePenalty kiểu Double và gán cho thuộc tính latePenalty.
     * Tác giả: baodang96
     */
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }
}
