package com.example.attendance.dto;

import java.time.LocalDate;

public class CourseLessonDto {
    private Long id;
    private Long courseId;
    private Integer lessonOrder;
    private LocalDate lessonDate;
    private Integer numPeriods;
    private Integer startPeriod;
    private Integer endPeriod;
    private String startTime; // HH:mm
    private String endTime;   // HH:mm
    private String shift;     // SANG, CHIEU, TOI
    private String status;    // UPCOMING, IN_PROGRESS, COMPLETED, MISSED
    private boolean editable;

    // Attached QR session info (if created)
    private String sessionId;
    private String sessionStatus;
    private Boolean canReopen;
    private Boolean hasReopened;
    private Long attendanceCount;
    private Long enrolledCount;

    public CourseLessonDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }

    public Integer getLessonOrder() { return lessonOrder; }
    public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

    public LocalDate getLessonDate() { return lessonDate; }
    public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

    public Integer getNumPeriods() { return numPeriods; }
    public void setNumPeriods(Integer numPeriods) { this.numPeriods = numPeriods; }

    public Integer getStartPeriod() { return startPeriod; }
    public void setStartPeriod(Integer startPeriod) { this.startPeriod = startPeriod; }

    public Integer getEndPeriod() { return endPeriod; }
    public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }

    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }

    public String getShift() { return shift; }
    public void setShift(String shift) { this.shift = shift; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public boolean isEditable() { return editable; }
    public void setEditable(boolean editable) { this.editable = editable; }

    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    public String getSessionStatus() { return sessionStatus; }
    public void setSessionStatus(String sessionStatus) { this.sessionStatus = sessionStatus; }

    public Boolean getCanReopen() { return canReopen; }
    public void setCanReopen(Boolean canReopen) { this.canReopen = canReopen; }

    public Boolean getHasReopened() { return hasReopened; }
    public void setHasReopened(Boolean hasReopened) { this.hasReopened = hasReopened; }

    public Long getAttendanceCount() { return attendanceCount; }
    public void setAttendanceCount(Long attendanceCount) { this.attendanceCount = attendanceCount; }

    public Long getEnrolledCount() { return enrolledCount; }
    public void setEnrolledCount(Long enrolledCount) { this.enrolledCount = enrolledCount; }
}
