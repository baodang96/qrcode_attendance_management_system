package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

public class AttendanceRequest {

    @NotBlank(message = "QR token is required")
    private String qrToken;

    private Double latitude;
    private Double longitude;
    private String deviceId;

    public AttendanceRequest() {}

    public AttendanceRequest(String qrToken) {
        this.qrToken = qrToken;
    }

    public AttendanceRequest(String qrToken, Double latitude, Double longitude) {
        this.qrToken = qrToken;
        this.latitude = latitude;
        this.longitude = longitude;
    }

    public AttendanceRequest(String qrToken, Double latitude, Double longitude, String deviceId) {
        this.qrToken = qrToken;
        this.latitude = latitude;
        this.longitude = longitude;
        this.deviceId = deviceId;
    }

    public String getQrToken() { return qrToken; }
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public String getDeviceId() { return deviceId; }
    public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
}
