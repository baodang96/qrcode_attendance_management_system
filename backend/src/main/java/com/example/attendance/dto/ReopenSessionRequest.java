package com.example.attendance.dto;

import jakarta.validation.constraints.Positive;

public class ReopenSessionRequest {

    @Positive(message = "Thời gian hiệu lực phải là số dương")
    private Integer durationMinutes = 15;

    private Double latitude;
    private Double longitude;
    private Double maxRadiusMeters;

    public ReopenSessionRequest() {}

    public ReopenSessionRequest(Integer durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public ReopenSessionRequest(Integer durationMinutes, Double latitude, Double longitude, Double maxRadiusMeters) {
        this.durationMinutes = durationMinutes;
        this.latitude = latitude;
        this.longitude = longitude;
        this.maxRadiusMeters = maxRadiusMeters;
    }

    public Integer getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public Double getMaxRadiusMeters() { return maxRadiusMeters; }
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }
}
