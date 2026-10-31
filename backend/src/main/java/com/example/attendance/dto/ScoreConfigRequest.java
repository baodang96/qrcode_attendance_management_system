package com.example.attendance.dto;

import jakarta.validation.constraints.NotNull;

public class ScoreConfigRequest {

    @NotNull
    private Boolean enabled;

    private Double defaultScore = 10.0;
    private Double absentPenalty = 1.0;
    private Double latePenalty = 0.5;

    public ScoreConfigRequest() {}

    public Boolean getEnabled() { return enabled; }
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    public Double getDefaultScore() { return defaultScore; }
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    public Double getAbsentPenalty() { return absentPenalty; }
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    public Double getLatePenalty() { return latePenalty; }
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }
}
