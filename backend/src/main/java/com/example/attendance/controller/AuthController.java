package com.example.attendance.controller;

import com.example.attendance.dto.LoginRequest;
import com.example.attendance.dto.LoginResponse;
import com.example.attendance.dto.RefreshTokenRequest;
import com.example.attendance.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Controller xử lý các yêu cầu xác thực tài khoản người dùng (đăng nhập, làm mới Access Token và đăng xuất).
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    // Dịch vụ xử lý nghiệp vụ xác thực thông tin đăng nhập và sinh chuỗi token bảo mật
    private final AuthService authService;

    /**
     * Khởi tạo AuthController với dịch vụ xác thực AuthService được tiêm vào qua constructor.
     * Nhận đối tượng AuthService để phục vụ kiểm tra thông tin đăng nhập của người dùng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /**
     * API xử lý yêu cầu đăng nhập vào hệ thống.
     * Nhận thông tin tài khoản và mật khẩu đã kiểm tra tính hợp lệ từ đối tượng LoginRequest,
     * chuyển tiếp cho AuthService kiểm tra xác thực và tạo token, sau đó trả về LoginResponse với mã HTTP 200 OK.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        // Đối tượng phản hồi chứa JWT token và thông tin người dùng sau khi đăng nhập thành công
        LoginResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    /**
     * API làm mới Access Token khi Access Token (30 phút) hết hạn bằng Refresh Token (7 ngày).
     */
    @PostMapping("/refresh")
    public ResponseEntity<LoginResponse> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return ResponseEntity.ok(authService.refreshToken(request.getRefreshToken()));
    }

    /**
     * API đăng xuất và thu hồi Refresh Token hiện tại.
     */
    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            @RequestBody(required = false) Map<String, String> body,
            Authentication authentication) {
        String refreshToken = body != null ? body.get("refreshToken") : null;
        Long userId = null;
        if (authentication != null && authentication.getName() != null) {
            try {
                userId = Long.parseLong(authentication.getName());
            } catch (NumberFormatException ignored) {}
        }
        authService.logout(refreshToken, userId);
        return ResponseEntity.ok(Map.of("message", "Đăng xuất thành công"));
    }
}
