package com.example.attendance.service;

import com.example.attendance.dto.ReportResponse;
import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final ClassGroupRepository classGroupRepository;
    private final ClassSessionRepository sessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentEnrollmentRepository enrollmentRepository;

    public ReportService(ClassGroupRepository classGroupRepository,
                         ClassSessionRepository sessionRepository,
                         AttendanceRecordRepository attendanceRecordRepository,
                         StudentEnrollmentRepository enrollmentRepository) {
        this.classGroupRepository = classGroupRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    public ReportResponse getReportForClassGroup(String classGroupId) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

        List<ClassSession> sessions = sessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId);
        long enrolledCount = enrollmentRepository.findByClassGroupId(classGroupId).size();

        List<ReportResponse.SessionSummary> sessionSummaries = sessions.stream()
                .map(session -> {
                    long attended = attendanceRecordRepository.countVerifiedBySessionId(session.getId());
                    double percent = enrolledCount > 0 ? (attended * 100.0 / enrolledCount) : 0;

                    ReportResponse.SessionSummary summary = new ReportResponse.SessionSummary();
                    summary.setSessionId(session.getId());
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

        var enrollments = enrollmentRepository.findByClassGroupId(classGroupId);
        long warningCount = 0;
        if (!sessions.isEmpty() && !enrollments.isEmpty()) {
            final long totalSess = sessions.size();
            warningCount = enrollments.stream().filter(e -> {
                long studentAttended = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(e.getStudent().getId(), classGroupId);
                double rate = (studentAttended * 100.0) / totalSess;
                return rate < 80.0;
            }).count();
        }

        ReportResponse report = new ReportResponse();
        report.setClassGroupId(classGroup.getId());
        report.setClassGroupName(classGroup.getName());
        report.setCourseName(classGroup.getCourse().getName());
        report.setCourseCode(classGroup.getCourse().getCode());
        if (classGroup.getCourse().getSemester() != null) {
            report.setSemester(classGroup.getCourse().getSemester().getName());
        }
        report.setTotalSessions(sessions.size());
        report.setTotalEnrolled(enrolledCount);
        report.setWarningStudentCount(warningCount);
        report.setAverageAttendancePercent(Math.round(averagePercent * 100.0) / 100.0);
        report.setSessions(sessionSummaries);

        return report;
    }

    public List<ReportResponse> getReportsForLecturer(String lecturerId) {
        List<ClassGroup> groups = classGroupRepository.findByLecturerId(lecturerId);
        return groups.stream()
                .map(group -> getReportForClassGroup(group.getId()))
                .collect(Collectors.toList());
    }

    public List<ReportResponse> getAllReports() {
        return classGroupRepository.findAll().stream()
                .map(group -> getReportForClassGroup(group.getId()))
                .collect(Collectors.toList());
    }
}
