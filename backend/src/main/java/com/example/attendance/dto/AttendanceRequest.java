package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

public class AttendanceRequest {

    @NotBlank(message = "QR token is required")
    private String qrToken;

    public AttendanceRequest() {}

    public AttendanceRequest(String qrToken) {
        this.qrToken = qrToken;
    }

    public String getQrToken() { return qrToken; }
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }
}
