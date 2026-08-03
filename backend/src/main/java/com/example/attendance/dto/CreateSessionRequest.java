package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public class CreateSessionRequest {

    @NotBlank(message = "Class group ID is required")
    private String classGroupId;

    @Positive(message = "Duration must be positive")
    private int durationMinutes = 10;

    public CreateSessionRequest() {}

    public CreateSessionRequest(String classGroupId, int durationMinutes) {
        this.classGroupId = classGroupId;
        this.durationMinutes = durationMinutes;
    }

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
}
