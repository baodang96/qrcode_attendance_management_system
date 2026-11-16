package com.example.attendance.dto;

import java.util.List;

public class ClassScoreStatistics {
    private String classGroupId;
    private String classGroupName;
    private String courseName;
    private Boolean scoringEnabled;
    private Double overallAverageScore;
    private List<SessionScoreStat> sessionStatistics;

    public ClassScoreStatistics() {}

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public String getClassGroupName() { return classGroupName; }
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    public String getCourseName() { return courseName; }
    public void setCourseName(String courseName) { this.courseName = courseName; }

    public Boolean getScoringEnabled() { return scoringEnabled; }
    public void setScoringEnabled(Boolean scoringEnabled) { this.scoringEnabled = scoringEnabled; }

    public Double getOverallAverageScore() { return overallAverageScore; }
    public void setOverallAverageScore(Double overallAverageScore) { this.overallAverageScore = overallAverageScore; }

    public List<SessionScoreStat> getSessionStatistics() { return sessionStatistics; }
    public void setSessionStatistics(List<SessionScoreStat> sessionStatistics) { this.sessionStatistics = sessionStatistics; }

    public static class SessionScoreStat {
        private String sessionId;
        private String startedAt;
        private Double averageScore;
        private long totalStudents;
        private Integer sessionNumber;

        public SessionScoreStat() {}

        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }

        public String getStartedAt() { return startedAt; }
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }

        public Double getAverageScore() { return averageScore; }
        public void setAverageScore(Double averageScore) { this.averageScore = averageScore; }

        public long getTotalStudents() { return totalStudents; }
        public void setTotalStudents(long totalStudents) { this.totalStudents = totalStudents; }

        public Integer getSessionNumber() { return sessionNumber; }
        public void setSessionNumber(Integer sessionNumber) { this.sessionNumber = sessionNumber; }
    }
}
