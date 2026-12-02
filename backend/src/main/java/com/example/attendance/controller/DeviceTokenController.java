package com.example.attendance.controller;

import com.example.attendance.dto.DeviceTokenRequest;
import com.example.attendance.service.DeviceTokenService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Controller quản lý việc đăng ký và hủy đăng ký token thiết bị (FCM Token) để nhận thông báo đẩy (Push Notification).
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/device-tokens")
public class DeviceTokenController {

    // Dịch vụ xử lý lưu trữ và xóa FCM token của thiết bị người dùng
    private final DeviceTokenService deviceTokenService;

    /**
     * Khởi tạo DeviceTokenController với dịch vụ quản lý token thiết bị DeviceTokenService.
     * Nhận đối tượng DeviceTokenService qua constructor để phục vụ các API đăng ký/hủy nhận thông báo đẩy.
     * Tác giả: baodang96
     * @author baodang96
     */
    public DeviceTokenController(DeviceTokenService deviceTokenService) {
        this.deviceTokenService = deviceTokenService;
    }

    /**
     * API đăng ký mã FCM token của thiết bị hiện tại gắn với tài khoản người dùng đang đăng nhập.
     * Trích xuất userId từ đối tượng Authentication, kết hợp với thông tin thiết bị trong DeviceTokenRequest
     * để lưu qua DeviceTokenService, sau đó trả về thông báo xác nhận thành công.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> registerToken(
            @Valid @RequestBody DeviceTokenRequest request,
            Authentication authentication) {
        // ID của người dùng đang đăng nhập cần liên kết với thiết bị nhận thông báo đẩy
        Long userId = Long.parseLong(authentication.getName());
        deviceTokenService.registerToken(userId, request);
        return ResponseEntity.ok(Map.of("message", "Đăng ký thiết bị nhận thông báo thành công"));
    }

    /**
     * API hủy đăng ký mã FCM token của thiết bị (thường gọi khi người dùng đăng xuất khỏi ứng dụng).
     * Đọc chuỗi fcmToken từ request body; nếu chuỗi tồn tại và không rỗng thì gọi DeviceTokenService xóa bỏ,
     * cuối cùng trả về thông điệp hủy đăng ký thành công.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/unregister")
    public ResponseEntity<Map<String, String>> unregisterToken(
            @RequestBody Map<String, String> body) {
        // Chuỗi mã FCM token của thiết bị cần hủy nhận thông báo đẩy được trích xuất từ body
        String fcmToken = body.get("fcmToken");
        if (fcmToken != null && !fcmToken.isBlank()) {
            deviceTokenService.unregisterToken(fcmToken);
        }
        return ResponseEntity.ok(Map.of("message", "Hủy đăng ký thiết bị thành công"));
    }
}
