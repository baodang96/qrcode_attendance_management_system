package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * DTO nhận Refresh Token từ client để gia hạn Access Token hoặc thu hồi khi đăng xuất.
 */
public class RefreshTokenRequest {

    @NotBlank(message = "Refresh token không được để trống")
    private String refreshToken;

    public RefreshTokenRequest() {}

    public RefreshTokenRequest(String refreshToken) {
        this.refreshToken = refreshToken;
    }

    public String getRefreshToken() { return refreshToken; }
    public void setRefreshToken(String refreshToken) { this.refreshToken = refreshToken; }
}
