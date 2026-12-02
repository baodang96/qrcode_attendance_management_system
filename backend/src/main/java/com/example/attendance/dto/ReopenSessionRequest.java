package com.example.attendance.dto;

import jakarta.validation.constraints.Positive;

/**
 * DTO chứa thông tin yêu cầu mở lại một phiên điểm danh đã đóng (dành cho giảng viên),
 * cho phép cấu hình lại thời lượng hiệu lực và tọa độ giới hạn khoảng cách GPS (geofencing).
 * Tác giả: baodang96
 */
public class ReopenSessionRequest {

    // Thời gian hiệu lực (tính bằng phút) khi mở lại phiên điểm danh, mặc định là 15 phút và bắt buộc là số nguyên dương
    @Positive(message = "Thời gian hiệu lực phải là số dương")
    private Integer durationMinutes = 15;

    // Vĩ độ GPS của vị trí giảng viên/lớp học dùng để kiểm tra khoảng cách điểm danh khi mở lại phiên
    private Double latitude;
    // Kinh độ GPS của vị trí giảng viên/lớp học dùng để kiểm tra khoảng cách điểm danh khi mở lại phiên
    private Double longitude;
    // Bán kính khoảng cách tối đa cho phép (tính bằng mét) tính từ tâm tọa độ lớp học khi điểm danh
    private Double maxRadiusMeters;

    /**
     * Khởi tạo đối tượng ReopenSessionRequest mặc định không tham số (giữ thời lượng mặc định 15 phút).
     * Tác giả: baodang96
     */
    public ReopenSessionRequest() {}

    /**
     * Khởi tạo đối tượng ReopenSessionRequest với thời lượng mở lại phiên điểm danh tùy chỉnh.
     * Nhận tham số đầu vào durationMinutes và gán trực tiếp cho thuộc tính durationMinutes.
     * Tác giả: baodang96
     */
    public ReopenSessionRequest(Integer durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    /**
     * Khởi tạo đối tượng ReopenSessionRequest với đầy đủ thời lượng hiệu lực và cấu hình vị trí GPS geofencing.
     * Nhận tham số đầu vào gồm durationMinutes, latitude, longitude, maxRadiusMeters và gán cho các thuộc tính tương ứng.
     * Tác giả: baodang96
     */
    public ReopenSessionRequest(Integer durationMinutes, Double latitude, Double longitude, Double maxRadiusMeters) {
        this.durationMinutes = durationMinutes;
        this.latitude = latitude;
        this.longitude = longitude;
        this.maxRadiusMeters = maxRadiusMeters;
    }

    /**
     * Lấy thời gian hiệu lực (số phút) của phiên điểm danh được mở lại.
     * Không nhận tham số đầu vào, trả về giá trị Integer durationMinutes.
     * Tác giả: baodang96
     */
    public Integer getDurationMinutes() { return durationMinutes; }

    /**
     * Thiết lập thời gian hiệu lực (số phút) khi mở lại phiên điểm danh.
     * Nhận tham số đầu vào durationMinutes kiểu Integer và gán cho thuộc tính durationMinutes.
     * Tác giả: baodang96
     */
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }

    /**
     * Lấy vĩ độ GPS tâm điểm danh của phiên mở lại.
     * Không nhận tham số đầu vào, trả về giá trị Double latitude.
     * Tác giả: baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Thiết lập vĩ độ GPS tâm điểm danh khi mở lại phiên.
     * Nhận tham số đầu vào latitude kiểu Double và gán cho thuộc tính latitude.
     * Tác giả: baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Lấy kinh độ GPS tâm điểm danh của phiên mở lại.
     * Không nhận tham số đầu vào, trả về giá trị Double longitude.
     * Tác giả: baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Thiết lập kinh độ GPS tâm điểm danh khi mở lại phiên.
     * Nhận tham số đầu vào longitude kiểu Double và gán cho thuộc tính longitude.
     * Tác giả: baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Lấy bán kính hợp lệ tối đa (mét) cho phép sinh viên điểm danh quanh vị trí lớp học.
     * Không nhận tham số đầu vào, trả về giá trị Double maxRadiusMeters.
     * Tác giả: baodang96
     */
    public Double getMaxRadiusMeters() { return maxRadiusMeters; }

    /**
     * Thiết lập bán kính hợp lệ tối đa (mét) cho phép sinh viên điểm danh quanh vị trí lớp học.
     * Nhận tham số đầu vào maxRadiusMeters kiểu Double và gán cho thuộc tính maxRadiusMeters.
     * Tác giả: baodang96
     */
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }
}
