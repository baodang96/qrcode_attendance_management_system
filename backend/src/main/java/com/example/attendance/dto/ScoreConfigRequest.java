package com.example.attendance.dto;

import jakarta.validation.constraints.NotNull;

public class ScoreConfigRequest {

    @NotNull
    private Boolean enabled;

    private Double defaultScore = 10.0;
    private Double absentExcusedPenalty = 2.0;
    private Double absentUnexcusedPenalty = 5.0;
    private Double bonusScore = 0.0;

    public ScoreConfigRequest() {}

    public Boolean getEnabled() { return enabled; }
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    public Double getDefaultScore() { return defaultScore; }
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    public Double getAbsentExcusedPenalty() { return absentExcusedPenalty; }
    public void setAbsentExcusedPenalty(Double absentExcusedPenalty) { this.absentExcusedPenalty = absentExcusedPenalty; }

    public Double getAbsentUnexcusedPenalty() { return absentUnexcusedPenalty; }
    public void setAbsentUnexcusedPenalty(Double absentUnexcusedPenalty) { this.absentUnexcusedPenalty = absentUnexcusedPenalty; }

    public Double getBonusScore() { return bonusScore; }
    public void setBonusScore(Double bonusScore) { this.bonusScore = bonusScore; }
}
