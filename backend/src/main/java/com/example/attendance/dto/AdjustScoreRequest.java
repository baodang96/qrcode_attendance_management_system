package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class AdjustScoreRequest {

    @NotNull
    private Double score;

    @NotBlank(message = "Lý do điều chỉnh điểm là bắt buộc")
    private String reason;

    public AdjustScoreRequest() {}

    public Double getScore() { return score; }
    public void setScore(Double score) { this.score = score; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
