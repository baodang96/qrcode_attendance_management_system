package com.example.attendance.dto;

public class ScoreConfigResponse {
    private String id;
    private String classGroupId;
    private Boolean enabled;
    private Double defaultScore;
    private Double absentExcusedPenalty;
    private Double absentUnexcusedPenalty;
    private Double bonusScore;

    public ScoreConfigResponse() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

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
