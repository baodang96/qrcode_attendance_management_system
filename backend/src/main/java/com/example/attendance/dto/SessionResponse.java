package com.example.attendance.dto;

import java.time.Instant;

public class SessionResponse {
    private String id;
    private String classGroupId;
    private String classGroupName;
    private String courseName;
    private String courseCode;
    private String lecturerId;
    private String lecturerName;
    private Instant startedAt;
    private Instant endedAt;
    private String qrToken;
    private Instant qrExpiresAt;
    private String status;
    private long attendanceCount;
    private long enrolledCount;

    public SessionResponse() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public String getClassGroupName() { return classGroupName; }
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    public String getCourseName() { return courseName; }
    public void setCourseName(String courseName) { this.courseName = courseName; }

    public String getCourseCode() { return courseCode; }
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    public String getLecturerId() { return lecturerId; }
    public void setLecturerId(String lecturerId) { this.lecturerId = lecturerId; }

    public String getLecturerName() { return lecturerName; }
    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }

    public String getQrToken() { return qrToken; }
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    public Instant getQrExpiresAt() { return qrExpiresAt; }
    public void setQrExpiresAt(Instant qrExpiresAt) { this.qrExpiresAt = qrExpiresAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public long getAttendanceCount() { return attendanceCount; }
    public void setAttendanceCount(long attendanceCount) { this.attendanceCount = attendanceCount; }

    public long getEnrolledCount() { return enrolledCount; }
    public void setEnrolledCount(long enrolledCount) { this.enrolledCount = enrolledCount; }
}
