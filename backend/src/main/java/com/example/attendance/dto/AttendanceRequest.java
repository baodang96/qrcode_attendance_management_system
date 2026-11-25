package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * DTO nhận dữ liệu yêu cầu quét mã QR điểm danh từ thiết bị của sinh viên gửi lên hệ thống.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AttendanceRequest {

    // Biến lưu chuỗi mã thông báo QR (token) mà sinh viên quét được để xác thực phiên điểm danh (bắt buộc không được trống)
    @NotBlank(message = "QR token is required")
    private String qrToken;

    // Biến lưu tọa độ vĩ độ GPS của thiết bị sinh viên tại thời điểm quét mã QR để kiểm tra khoảng cách hợp lệ
    private Double latitude;
    // Biến lưu tọa độ kinh độ GPS của thiết bị sinh viên tại thời điểm quét mã QR để kiểm tra khoảng cách hợp lệ
    private Double longitude;
    // Biến lưu mã định danh thiết bị của sinh viên nhằm chống gian lận điểm danh hộ trên cùng một thiết bị
    private String deviceId;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế ánh xạ dữ liệu JSON sang đối tượng Java.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRequest() {}

    /**
     * Hàm khởi tạo nhận vào duy nhất mã QR token.
     * Hoạt động: Nhận tham số qrToken kiểu String và gán vào thuộc tính qrToken của đối tượng (dùng khi không truyền thông tin tọa độ và thiết bị).
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRequest(String qrToken) {
        this.qrToken = qrToken;
    }

    /**
     * Hàm khởi tạo nhận vào mã QR token cùng tọa độ vị trí địa lý GPS.
     * Hoạt động: Nhận các tham số qrToken, latitude (vĩ độ), longitude (kinh độ) và gán lần lượt vào các thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRequest(String qrToken, Double latitude, Double longitude) {
        this.qrToken = qrToken;
        this.latitude = latitude;
        this.longitude = longitude;
    }

    /**
     * Hàm khởi tạo đầy đủ tham số bao gồm mã QR token, tọa độ GPS và mã định danh thiết bị.
     * Hoạt động: Nhận các tham số qrToken, latitude, longitude, deviceId và gán đầy đủ vào các thuộc tính thành viên tương ứng của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRequest(String qrToken, Double latitude, Double longitude, String deviceId) {
        this.qrToken = qrToken;
        this.latitude = latitude;
        this.longitude = longitude;
        this.deviceId = deviceId;
    }

    /**
     * Phương thức lấy chuỗi mã QR token.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi qrToken hiện tại của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getQrToken() { return qrToken; }

    /**
     * Phương thức thiết lập chuỗi mã QR token.
     * Hoạt động: Nhận tham số qrToken kiểu String và gán vào thuộc tính qrToken của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    /**
     * Phương thức lấy vĩ độ GPS của thiết bị điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị vĩ độ lưu trong thuộc tính latitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Phương thức thiết lập vĩ độ GPS cho yêu cầu điểm danh.
     * Hoạt động: Nhận tham số latitude kiểu Double và gán vào thuộc tính latitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Phương thức lấy kinh độ GPS của thiết bị điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị kinh độ lưu trong thuộc tính longitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Phương thức thiết lập kinh độ GPS cho yêu cầu điểm danh.
     * Hoạt động: Nhận tham số longitude kiểu Double và gán vào thuộc tính longitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Phương thức lấy mã định danh thiết bị điểm danh của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã thiết bị lưu trong thuộc tính deviceId.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getDeviceId() { return deviceId; }

    /**
     * Phương thức thiết lập mã định danh thiết bị điểm danh của sinh viên.
     * Hoạt động: Nhận tham số deviceId kiểu String và gán vào thuộc tính deviceId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
}
