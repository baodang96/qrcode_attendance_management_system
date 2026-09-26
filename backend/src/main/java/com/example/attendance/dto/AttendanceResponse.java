package com.example.attendance.dto;

import java.time.Instant;

public class AttendanceResponse {
    private String id;
    private String sessionId;
    private String studentId;
    private String studentName;
    private String studentEmail;
    private Instant scannedAt;
    private String verificationStatus;
    private String note;
    private String message;

    public AttendanceResponse() {}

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

    public Instant getScannedAt() { return scannedAt; }
    public void setScannedAt(Instant scannedAt) { this.scannedAt = scannedAt; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
