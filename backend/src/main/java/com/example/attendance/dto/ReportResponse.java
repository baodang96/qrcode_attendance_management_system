package com.example.attendance.dto;

import java.util.List;

public class ReportResponse {
    private String classGroupId;
    private String classGroupName;
    private String courseName;
    private String courseCode;
    private String semester;
    private long totalSessions;
    private long courseTotalSessions;
    private long totalEnrolled;
    private long warningStudentCount;
    private double averageAttendancePercent;
    private List<SessionSummary> sessions;

    public ReportResponse() {}

    public String getClassGroupId() { return classGroupId; }
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    public String getClassGroupName() { return classGroupName; }
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    public String getCourseName() { return courseName; }
    public void setCourseName(String courseName) { this.courseName = courseName; }

    public String getCourseCode() { return courseCode; }
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    public String getSemester() { return semester; }
    public void setSemester(String semester) { this.semester = semester; }

    public long getTotalSessions() { return totalSessions; }
    public void setTotalSessions(long totalSessions) { this.totalSessions = totalSessions; }

    public long getCourseTotalSessions() { return courseTotalSessions; }
    public void setCourseTotalSessions(long courseTotalSessions) { this.courseTotalSessions = courseTotalSessions; }

    public long getTotalEnrolled() { return totalEnrolled; }
    public void setTotalEnrolled(long totalEnrolled) { this.totalEnrolled = totalEnrolled; }

    public long getWarningStudentCount() { return warningStudentCount; }
    public void setWarningStudentCount(long warningStudentCount) { this.warningStudentCount = warningStudentCount; }

    public double getAverageAttendancePercent() { return averageAttendancePercent; }
    public void setAverageAttendancePercent(double averageAttendancePercent) { this.averageAttendancePercent = averageAttendancePercent; }

    public List<SessionSummary> getSessions() { return sessions; }
    public void setSessions(List<SessionSummary> sessions) { this.sessions = sessions; }

    public static class SessionSummary {
        private String sessionId;
        private Integer lessonOrder;
        private String lessonDate;
        private String startedAt;
        private long attendedCount;
        private long enrolledCount;
        private double attendancePercent;

        public SessionSummary() {}

        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }

        public Integer getLessonOrder() { return lessonOrder; }
        public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

        public String getLessonDate() { return lessonDate; }
        public void setLessonDate(String lessonDate) { this.lessonDate = lessonDate; }

        public String getStartedAt() { return startedAt; }
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }

        public long getAttendedCount() { return attendedCount; }
        public void setAttendedCount(long attendedCount) { this.attendedCount = attendedCount; }

        public long getEnrolledCount() { return enrolledCount; }
        public void setEnrolledCount(long enrolledCount) { this.enrolledCount = enrolledCount; }

        public double getAttendancePercent() { return attendancePercent; }
        public void setAttendancePercent(double attendancePercent) { this.attendancePercent = attendancePercent; }
    }
}
