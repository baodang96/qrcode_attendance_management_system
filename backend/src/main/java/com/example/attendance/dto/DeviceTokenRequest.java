package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * DTO nhận dữ liệu đăng ký hoặc cập nhật mã FCM token thiết bị của người dùng để phục vụ gửi thông báo đẩy (Push Notification).
 * Tác giả: baodang96
 * @author baodang96
 */
public class DeviceTokenRequest {

    // Biến lưu chuỗi mã thông báo Firebase Cloud Messaging (FCM token) định danh trình duyệt/thiết bị nhận thông báo đẩy (bắt buộc không được để trống)
    @NotBlank(message = "FCM token không được để trống")
    private String fcmToken;

    // Biến lưu chuỗi mô tả thông tin thiết bị hoặc trình duyệt (User-Agent, hệ điều hành, tên máy) của người dùng
    private String deviceInfo;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế giải tuần tự hóa JSON sang đối tượng Java.
     * Tác giả: baodang96
     * @author baodang96
     */
    public DeviceTokenRequest() {}

    /**
     * Hàm khởi tạo đầy đủ tham số để tạo đối tượng yêu cầu lưu token thiết bị.
     * Hoạt động: Nhận tham số fcmToken và deviceInfo kiểu String, sau đó gán lần lượt vào các thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public DeviceTokenRequest(String fcmToken, String deviceInfo) {
        this.fcmToken = fcmToken;
        this.deviceInfo = deviceInfo;
    }

    /**
     * Phương thức lấy chuỗi mã FCM token của thiết bị.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi fcmToken lưu trong đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getFcmToken() { return fcmToken; }

    /**
     * Phương thức thiết lập chuỗi mã FCM token cho thiết bị.
     * Hoạt động: Nhận tham số fcmToken kiểu String và gán vào thuộc tính fcmToken của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setFcmToken(String fcmToken) { this.fcmToken = fcmToken; }

    /**
     * Phương thức lấy thông tin mô tả thiết bị của người dùng.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thông tin thiết bị lưu trong thuộc tính deviceInfo.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getDeviceInfo() { return deviceInfo; }

    /**
     * Phương thức thiết lập thông tin mô tả thiết bị của người dùng.
     * Hoạt động: Nhận tham số deviceInfo kiểu String và gán vào thuộc tính deviceInfo của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDeviceInfo(String deviceInfo) { this.deviceInfo = deviceInfo; }
}
