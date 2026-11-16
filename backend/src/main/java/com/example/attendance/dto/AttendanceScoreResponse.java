package com.example.attendance.dto;

import java.time.Instant;

public class AttendanceScoreResponse {
    private String id;
    private String sessionId;
    private String studentId;
    private String studentName;
    private String studentEmail;
    private Double score;
    private String reason;
    private Boolean isManuallyAdjusted;
    private String adjustedByName;
    private Instant updatedAt;
    private Instant sessionStartedAt;
    private Integer sessionNumber;

    public AttendanceScoreResponse() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getStudentEmail() { return studentEmail; }
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    public Double getScore() { return score; }
    public void setScore(Double score) { this.score = score; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public Boolean getIsManuallyAdjusted() { return isManuallyAdjusted; }
    public void setIsManuallyAdjusted(Boolean isManuallyAdjusted) { this.isManuallyAdjusted = isManuallyAdjusted; }

    public String getAdjustedByName() { return adjustedByName; }
    public void setAdjustedByName(String adjustedByName) { this.adjustedByName = adjustedByName; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getSessionStartedAt() { return sessionStartedAt; }
    public void setSessionStartedAt(Instant sessionStartedAt) { this.sessionStartedAt = sessionStartedAt; }

    public Integer getSessionNumber() { return sessionNumber; }
    public void setSessionNumber(Integer sessionNumber) { this.sessionNumber = sessionNumber; }
}
