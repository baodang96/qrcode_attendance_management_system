package com.example.attendance.dto;

public class ScoreConfigResponse {
    private String id;
    private String classGroupId;
    private Boolean enabled;
    private Double defaultScore;
    private Double absentPenalty;
    private Double latePenalty;

    public ScoreConfigResponse() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public Boolean getEnabled() { return enabled; }
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    public Double getDefaultScore() { return defaultScore; }
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    public Double getAbsentPenalty() { return absentPenalty; }
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    public Double getLatePenalty() { return latePenalty; }
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }
}
