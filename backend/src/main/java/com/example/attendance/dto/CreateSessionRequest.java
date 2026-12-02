package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

/**
 * DTO nhận dữ liệu yêu cầu khởi tạo một phiên điểm danh mã QR mới từ giảng viên.
 * Tác giả: baodang96
 * @author baodang96
 */
public class CreateSessionRequest {

    // Biến lưu mã định danh của nhóm lớp/lớp học phần cần mở phiên điểm danh (bắt buộc không được để trống)
    @NotBlank(message = "Class group ID is required")
    private String classGroupId;

    // Biến lưu thời lượng hiệu lực của phiên điểm danh tính bằng phút (mặc định là 10 phút, bắt buộc là số dương)
    @Positive(message = "Duration must be positive")
    private int durationMinutes = 10;

    // Biến lưu tọa độ vĩ độ GPS của vị trí phòng học/giảng viên làm tâm kiểm tra khoảng cách điểm danh
    private Double latitude;
    // Biến lưu tọa độ kinh độ GPS của vị trí phòng học/giảng viên làm tâm kiểm tra khoảng cách điểm danh
    private Double longitude;
    // Biến lưu bán kính tối đa cho phép (tính bằng mét) để sinh viên quét mã hợp lệ quanh vị trí của giảng viên
    private Double maxRadiusMeters;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế giải tuần tự hóa JSON của Jackson.
     * Tác giả: baodang96
     * @author baodang96
     */
    public CreateSessionRequest() {}

    /**
     * Hàm khởi tạo nhận vào mã nhóm lớp và thời lượng phiên điểm danh.
     * Hoạt động: Nhận các tham số classGroupId và durationMinutes, sau đó gán vào các thuộc tính tương ứng của đối tượng (dùng khi không giới hạn vị trí GPS).
     * Tác giả: baodang96
     * @author baodang96
     */
    public CreateSessionRequest(String classGroupId, int durationMinutes) {
        this.classGroupId = classGroupId;
        this.durationMinutes = durationMinutes;
    }

    /**
     * Hàm khởi tạo đầy đủ tham số bao gồm mã nhóm lớp, thời lượng phiên và cấu hình giới hạn tọa độ địa lý GPS.
     * Hoạt động: Nhận các tham số classGroupId, durationMinutes, latitude, longitude và maxRadiusMeters, sau đó gán lần lượt vào các thuộc tính thành viên của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public CreateSessionRequest(String classGroupId, int durationMinutes, Double latitude, Double longitude, Double maxRadiusMeters) {
        this.classGroupId = classGroupId;
        this.durationMinutes = durationMinutes;
        this.latitude = latitude;
        this.longitude = longitude;
        this.maxRadiusMeters = maxRadiusMeters;
    }

    /**
     * Phương thức lấy mã định danh nhóm lớp học phần cần tạo phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi classGroupId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Phương thức thiết lập mã định danh nhóm lớp học phần cần tạo phiên điểm danh.
     * Hoạt động: Nhận tham số classGroupId kiểu String và gán vào thuộc tính classGroupId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Phương thức lấy thời lượng hiệu lực của phiên điểm danh (tính bằng phút).
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị số nguyên int lưu trong thuộc tính durationMinutes.
     * Tác giả: baodang96
     * @author baodang96
     */
    public int getDurationMinutes() { return durationMinutes; }

    /**
     * Phương thức thiết lập thời lượng hiệu lực cho phiên điểm danh (tính bằng phút).
     * Hoạt động: Nhận tham số durationMinutes kiểu int và gán vào thuộc tính durationMinutes của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }

    /**
     * Phương thức lấy tọa độ vĩ độ GPS tâm điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính latitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Phương thức thiết lập tọa độ vĩ độ GPS tâm điểm danh.
     * Hoạt động: Nhận tham số latitude kiểu Double và gán vào thuộc tính latitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Phương thức lấy tọa độ kinh độ GPS tâm điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính longitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Phương thức thiết lập tọa độ kinh độ GPS tâm điểm danh.
     * Hoạt động: Nhận tham số longitude kiểu Double và gán vào thuộc tính longitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Phương thức lấy bán kính điểm danh hợp lệ tối đa tính bằng mét.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính maxRadiusMeters.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getMaxRadiusMeters() { return maxRadiusMeters; }

    /**
     * Phương thức thiết lập bán kính điểm danh hợp lệ tối đa tính bằng mét.
     * Hoạt động: Nhận tham số maxRadiusMeters kiểu Double và gán vào thuộc tính maxRadiusMeters của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }
}
