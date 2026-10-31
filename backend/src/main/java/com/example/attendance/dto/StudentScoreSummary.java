package com.example.attendance.dto;

import java.util.List;

public class StudentScoreSummary {
    private String studentId;
    private String studentName;
    private String studentEmail;
    private List<AttendanceScoreResponse> sessionScores;
    private Double averageScore;
    private Double totalScore;

    public StudentScoreSummary() {}

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public String getStudentName() { return studentName; }
    public void setStudentName(String studentName) { this.studentName = studentName; }

    public String getStudentEmail() { return studentEmail; }
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    public List<AttendanceScoreResponse> getSessionScores() { return sessionScores; }
    public void setSessionScores(List<AttendanceScoreResponse> sessionScores) { this.sessionScores = sessionScores; }

    public Double getAverageScore() { return averageScore; }
    public void setAverageScore(Double averageScore) { this.averageScore = averageScore; }

    public Double getTotalScore() { return totalScore; }
    public void setTotalScore(Double totalScore) { this.totalScore = totalScore; }
}
