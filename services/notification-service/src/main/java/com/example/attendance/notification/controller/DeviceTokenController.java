package com.example.attendance.notification.controller;

import com.example.attendance.notification.dto.DeviceTokenRequest;
import com.example.attendance.notification.service.DeviceTokenService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/device-tokens")
public class DeviceTokenController {

    private final DeviceTokenService deviceTokenService;

    public DeviceTokenController(DeviceTokenService deviceTokenService) {
        this.deviceTokenService = deviceTokenService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> registerToken(
            @Valid @RequestBody DeviceTokenRequest request,
            Authentication authentication) {
        Long userId = Long.parseLong(authentication.getName());
        deviceTokenService.registerToken(userId, request);
        return ResponseEntity.ok(Map.of("message", "Đăng ký thiết bị nhận thông báo thành công"));
    }

    @PostMapping("/unregister")
    public ResponseEntity<Map<String, String>> unregisterToken(@RequestBody Map<String, String> body) {
        String fcmToken = body.get("fcmToken");
        if (fcmToken != null && !fcmToken.isBlank()) {
            deviceTokenService.unregisterToken(fcmToken);
        }
        return ResponseEntity.ok(Map.of("message", "Hủy đăng ký thiết bị thành công"));
    }
}
