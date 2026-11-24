package com.example.attendance.service;

import com.example.attendance.dto.ReportResponse;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final CourseRepository courseRepository;
    private final ClassSessionRepository sessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentEnrollmentRepository enrollmentRepository;

    public ReportService(CourseRepository courseRepository,
                         ClassSessionRepository sessionRepository,
                         AttendanceRecordRepository attendanceRecordRepository,
                         StudentEnrollmentRepository enrollmentRepository) {
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    public ReportResponse getReportForClassGroup(String classGroupId) {
        Long cid = parseLong(classGroupId);
        if (cid == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }
        Course course = courseRepository.findById(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        // Báo cáo & thống kê: Chỉ tính và hiển thị các phiên điểm danh đã đóng (CLOSED), ưu tiên sắp xếp theo lessonOrder ASC (fallback startedAt ASC)
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid)
                .stream()
                .filter(session -> session.getStatus() == SessionStatus.CLOSED)
                .sorted(java.util.Comparator
                        .comparing((ClassSession s) -> s.getLesson() != null && s.getLesson().getLessonOrder() != null
                                ? s.getLesson().getLessonOrder() : Integer.MAX_VALUE)
                        .thenComparing(ClassSession::getStartedAt, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                .collect(Collectors.toList());
        var enrollments = enrollmentRepository.findByCourseId(cid);
        long enrolledCount = enrollments.size();

        List<ReportResponse.SessionSummary> sessionSummaries = sessions.stream()
                .map(session -> {
                    long attended = attendanceRecordRepository.countVerifiedBySessionId(session.getId());
                    double percent = enrolledCount > 0 ? (attended * 100.0 / enrolledCount) : 0;

                    ReportResponse.SessionSummary summary = new ReportResponse.SessionSummary();
                    summary.setSessionId(session.getId() != null ? session.getId().toString() : null);
                    if (session.getLesson() != null) {
                        summary.setLessonOrder(session.getLesson().getLessonOrder());
                        summary.setLessonDate(session.getLesson().getLessonDate() != null ? session.getLesson().getLessonDate().toString() : null);
                    }
                    summary.setStartedAt(session.getStartedAt().toString());
                    summary.setAttendedCount(attended);
                    summary.setEnrolledCount(enrolledCount);
                    summary.setAttendancePercent(Math.round(percent * 100.0) / 100.0);
                    return summary;
                })
                .collect(Collectors.toList());

        double averagePercent = sessionSummaries.stream()
                .mapToDouble(ReportResponse.SessionSummary::getAttendancePercent)
                .average()
                .orElse(0);

        long warningCount = 0;
        int courseTotalSessions = (course.getTotalSessions() != null && course.getTotalSessions() > 0)
                ? course.getTotalSessions()
                : 15;

        if (!enrollments.isEmpty()) {
            final long totalConductedSessions = sessions.size();
            warningCount = enrollments.stream().filter(e -> {
                if (Boolean.TRUE.equals(e.getExamBanned())) {
                    return true;
                }
                if (totalConductedSessions == 0) {
                    return false;
                }
                long studentAttended = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(e.getStudent().getId(), cid);
                long missedSessions = Math.max(0, totalConductedSessions - studentAttended);
                // Tỉ lệ an toàn = (Tổng số buổi môn - số buổi vắng) / Tổng số buổi môn * 100%
                double safetyRate = Math.max(0.0, Math.round(((courseTotalSessions - missedSessions) * 100.0) / courseTotalSessions));
                // Đồng bộ ngưỡng cảnh báo cấm thi < 80% với Frontend
                return safetyRate < 80.0;
            }).count();
        }

        ReportResponse report = new ReportResponse();
        report.setClassGroupId(course.getId() != null ? course.getId().toString() : null);
        report.setClassGroupName(course.getName());
        report.setCourseName(course.getSubject() != null ? course.getSubject().getName() : "");
        report.setCourseCode(course.getSubject() != null ? course.getSubject().getCode() : "");
        if (course.getSemester() != null) {
            report.setSemester(course.getSemester().getName());
        }
        report.setTotalSessions(sessions.size());
        report.setCourseTotalSessions(courseTotalSessions);
        report.setTotalEnrolled(enrolledCount);
        report.setWarningStudentCount(warningCount);
        report.setAverageAttendancePercent(Math.round(averagePercent * 100.0) / 100.0);
        report.setSessions(sessionSummaries);

        return report;
    }

    public List<ReportResponse> getReportsForLecturer(String lecturerId) {
        Long lid = parseLong(lecturerId);
        List<Course> courses = lid != null ? courseRepository.findByLecturerId(lid) : List.of();
        return courses.stream()
                .map(course -> getReportForClassGroup(String.valueOf(course.getId())))
                .collect(Collectors.toList());
    }

    public List<ReportResponse> getAllReports() {
        return courseRepository.findAll().stream()
                .map(course -> getReportForClassGroup(String.valueOf(course.getId())))
                .collect(Collectors.toList());
    }

    private Long parseLong(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Long.parseLong(s.trim());
        } catch (Exception e) {
            return null;
        }
    }
}
