package com.example.attendance.dto;

public class UpdateAttendanceRequest {
    private String verificationStatus;
    private String note;

    public UpdateAttendanceRequest() {}

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
