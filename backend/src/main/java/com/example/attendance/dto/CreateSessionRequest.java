package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public class CreateSessionRequest {

    @NotBlank(message = "Class group ID is required")
    private String classGroupId;

    @Positive(message = "Duration must be positive")
    private int durationMinutes = 10;

    private Double latitude;
    private Double longitude;
    private Double maxRadiusMeters;

    public CreateSessionRequest() {}

    public CreateSessionRequest(String classGroupId, int durationMinutes) {
        this.classGroupId = classGroupId;
        this.durationMinutes = durationMinutes;
    }

    public CreateSessionRequest(String classGroupId, int durationMinutes, Double latitude, Double longitude, Double maxRadiusMeters) {
        this.classGroupId = classGroupId;
        this.durationMinutes = durationMinutes;
        this.latitude = latitude;
        this.longitude = longitude;
        this.maxRadiusMeters = maxRadiusMeters;
    }

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public Double getMaxRadiusMeters() { return maxRadiusMeters; }
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }
}
