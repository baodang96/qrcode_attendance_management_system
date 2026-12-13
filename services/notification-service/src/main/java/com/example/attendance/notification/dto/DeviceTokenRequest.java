package com.example.attendance.notification.dto;

import jakarta.validation.constraints.NotBlank;

public class DeviceTokenRequest {

    @NotBlank(message = "FCM token không được để trống")
    private String fcmToken;

    private String deviceInfo;

    public DeviceTokenRequest() {
    }

    public DeviceTokenRequest(String fcmToken, String deviceInfo) {
        this.fcmToken = fcmToken;
        this.deviceInfo = deviceInfo;
    }

    public String getFcmToken() { return fcmToken; }
    public void setFcmToken(String fcmToken) { this.fcmToken = fcmToken; }
    public String getDeviceInfo() { return deviceInfo; }
    public void setDeviceInfo(String deviceInfo) { this.deviceInfo = deviceInfo; }
}
