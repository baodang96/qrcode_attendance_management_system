package com.example.attendance.service;

import com.example.attendance.dto.ClassScoreStatistics;
import com.example.attendance.dto.ReportResponse;
import com.example.attendance.dto.StudentScoreSummary;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReportAndScoreLessonOrderTest {

    @Mock private CourseRepository courseRepository;
    @Mock private ClassSessionRepository sessionRepository;
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    @Mock private StudentEnrollmentRepository enrollmentRepository;
    @Mock private AttendanceScoreConfigRepository configRepository;
    @Mock private AttendanceScoreRepository scoreRepository;
    @Mock private UserRepository userRepository;

    private ReportService reportService;
    private AttendanceScoreService attendanceScoreService;

    private Course course;
    private User lecturer;
    private User student;
    private ClassSession sessionLesson1;
    private ClassSession sessionLesson3; // Buổi 2 bỏ trống (không tạo QR)

    @BeforeEach
    void setUp() {
        reportService = new ReportService(courseRepository, sessionRepository, attendanceRecordRepository, enrollmentRepository);
        attendanceScoreService = new AttendanceScoreService(
                configRepository, scoreRepository, courseRepository, sessionRepository,
                enrollmentRepository, attendanceRecordRepository, userRepository
        );

        Subject subject = new Subject();
        subject.setId(1L);
        subject.setCode("CS201");
        subject.setName("Lập Trình Web");

        course = new Course();
        course.setId(10L);
        course.setName("DHKTPM17A - Nhóm 1");
        course.setSubject(subject);
        course.setTotalSessions(10);
        course.setTotalPeriods(30);

        lecturer = new User();
        lecturer.setId(2L);
        lecturer.setName("TS. Nguyễn Văn A");

        student = new User();
        student.setId(3L);
        student.setName("Nguyễn Văn An");
        student.setEmail("an@student.iuh.edu.vn");
        student.setRole(Role.STUDENT);

        CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);
        l1.setId(101L);
        // Buổi 2 (17/09) không tạo mã QR -> bỏ trống
        CourseLesson l3 = new CourseLesson(course, 3, LocalDate.of(2026, 9, 24), 3, 1);
        l3.setId(103L);

        sessionLesson1 = new ClassSession(course, lecturer, Instant.parse("2026-09-10T00:00:00Z"), "tok-1", Instant.parse("2026-09-10T00:15:00Z"));
        sessionLesson1.setId(1001L);
        sessionLesson1.setLesson(l1);
        sessionLesson1.setStatus(SessionStatus.CLOSED);

        sessionLesson3 = new ClassSession(course, lecturer, Instant.parse("2026-09-24T00:00:00Z"), "tok-3", Instant.parse("2026-09-24T00:15:00Z"));
        sessionLesson3.setId(1003L);
        sessionLesson3.setLesson(l3);
        sessionLesson3.setStatus(SessionStatus.CLOSED);
    }

    @Test
    @DisplayName("Báo cáo chuyên cần giữ nguyên lessonOrder (Buổi 1, Buổi 3) khi Buổi 2 bỏ trống không tạo QR")
    void reportPreservesLessonOrderWhenMiddleLessonSkipped() {
        StudentEnrollment enrollment = new StudentEnrollment(course, student);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L)).thenReturn(List.of(sessionLesson1, sessionLesson3));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(enrollment));
        when(attendanceRecordRepository.countVerifiedBySessionId(1001L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1003L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(3L, 10L)).thenReturn(2L);

        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(2, report.getTotalSessions());
        assertEquals(2, report.getSessions().size());
        assertEquals(1, report.getSessions().get(0).getLessonOrder());
        assertEquals("2026-09-10", report.getSessions().get(0).getLessonDate());
        assertEquals(3, report.getSessions().get(1).getLessonOrder(), "Buổi 3 không được bị xô lệch thành Buổi 2!");
        assertEquals("2026-09-24", report.getSessions().get(1).getLessonDate());
    }

    @Test
    @DisplayName("L2: ReportService ưu tiên sắp xếp theo lessonOrder ASC (dù startedAt trả về ngược thứ tự), lesson null xuống cuối")
    void reportSortsSessionsByLessonOrderAsc() {
        CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 17), 3, 1);
        l2.setId(102L);
        ClassSession sessionLesson2 = new ClassSession(course, lecturer,
                Instant.parse("2026-09-17T00:00:00Z"), "tok-2", Instant.parse("2026-09-17T00:15:00Z"));
        sessionLesson2.setId(1002L);
        sessionLesson2.setLesson(l2);
        sessionLesson2.setStatus(SessionStatus.CLOSED);

        // Phiên cũ không gắn lesson (lesson == null) -> phải bị đẩy xuống cuối
        ClassSession legacySession = new ClassSession(course, lecturer,
                Instant.parse("2026-09-01T00:00:00Z"), "tok-legacy", Instant.parse("2026-09-01T00:15:00Z"));
        legacySession.setId(1000L);
        legacySession.setLesson(null);
        legacySession.setStatus(SessionStatus.CLOSED);

        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        // Cố tình trả về lộn xộn: legacy(null), Buổi 3, Buổi 1, Buổi 2
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L))
                .thenReturn(List.of(legacySession, sessionLesson3, sessionLesson1, sessionLesson2));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(1000L)).thenReturn(0L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1001L)).thenReturn(0L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1002L)).thenReturn(0L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1003L)).thenReturn(0L);

        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(4, report.getSessions().size());
        assertEquals(1, report.getSessions().get(0).getLessonOrder());
        assertEquals(2, report.getSessions().get(1).getLessonOrder());
        assertEquals(3, report.getSessions().get(2).getLessonOrder());
        assertNull(report.getSessions().get(3).getLessonOrder());
        assertEquals("1000", report.getSessions().get(3).getSessionId());
    }

    @Test
    @DisplayName("L3: ReportService tính ngưỡng cảnh báo cấm thi < 80% (80% an toàn, <80% cảnh báo, examBanned luôn cảnh báo)")
    void reportWarningCountUsesBelow80PercentThreshold() {
        // Tổng môn học = 10 buổi; đã diễn ra 3 phiên CLOSED
        CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 17), 3, 1);
        l2.setId(102L);
        ClassSession sessionLesson2 = new ClassSession(course, lecturer,
                Instant.parse("2026-09-17T00:00:00Z"), "tok-2", Instant.parse("2026-09-17T00:15:00Z"));
        sessionLesson2.setId(1002L);
        sessionLesson2.setLesson(l2);
        sessionLesson2.setStatus(SessionStatus.CLOSED);

        User studentAt80 = new User(); studentAt80.setId(31L); studentAt80.setName("SV Đạt 80%");
        User studentAt70 = new User(); studentAt70.setId(32L); studentAt70.setName("SV Dưới 80%");
        User studentBanned = new User(); studentBanned.setId(33L); studentBanned.setName("SV Bị Cấm Thi");

        StudentEnrollment e1 = new StudentEnrollment(course, studentAt80);
        StudentEnrollment e2 = new StudentEnrollment(course, studentAt70);
        StudentEnrollment e3 = new StudentEnrollment(course, studentBanned);
        e3.setExamBanned(true);

        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L))
                .thenReturn(List.of(sessionLesson1, sessionLesson2, sessionLesson3));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(e1, e2, e3));
        when(attendanceRecordRepository.countVerifiedBySessionId(1001L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1002L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1003L)).thenReturn(1L);

        // SV 31: đi 1/3 -> vắng 2 -> safetyRate = (10 - 2)/10 = 80% -> KHÔNG cảnh báo (< 80% là false)
        when(attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(31L, 10L)).thenReturn(1L);
        // SV 32: đi 0/3 -> vắng 3 -> safetyRate = (10 - 3)/10 = 70% -> CẢNH BÁO (< 80% là true)
        when(attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(32L, 10L)).thenReturn(0L);
        // SV 33: examBanned == true -> CẢNH BÁO (short-circuit trước khi query attendance)

        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(3, report.getTotalEnrolled());
        assertEquals(2, report.getWarningStudentCount(),
                "Chỉ SV 70% và SV examBanned=true bị cảnh báo; SV đúng mốc 80% phải an toàn!");
    }

    @Test
    @DisplayName("Điểm chuyên cần & thống kê lớp giữ nguyên số thứ tự Buổi 1 và Buổi 3 khi Buổi 2 bỏ trống")
    void attendanceScoresPreserveLessonOrderWhenMiddleLessonSkipped() {
        StudentEnrollment enrollment = new StudentEnrollment(course, student);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(configRepository.findByCourseId(10L)).thenReturn(Optional.empty());
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(enrollment));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L)).thenReturn(List.of(sessionLesson1, sessionLesson3));
        when(scoreRepository.findBySession_Course_Id(10L)).thenReturn(Collections.emptyList());
        when(scoreRepository.findBySessionId(1001L)).thenReturn(Collections.emptyList());
        when(scoreRepository.findBySessionId(1003L)).thenReturn(Collections.emptyList());
        when(userRepository.findById(3L)).thenReturn(Optional.of(student));
        when(scoreRepository.findByStudentIdAndSession_Course_Id(3L, 10L)).thenReturn(Collections.emptyList());

        // 1. getScoresForClassGroup
        List<StudentScoreSummary> classScores = attendanceScoreService.getScoresForClassGroup("10");
        assertEquals(1, classScores.size());
        assertEquals(2, classScores.get(0).getSessionScores().size());
        assertEquals(1, classScores.get(0).getSessionScores().get(0).getSessionNumber());
        assertEquals(3, classScores.get(0).getSessionScores().get(1).getSessionNumber());

        // 2. getScoresForStudentInClass
        StudentScoreSummary studentScore = attendanceScoreService.getScoresForStudentInClass("3", "10");
        assertEquals(1, studentScore.getSessionScores().get(0).getSessionNumber());
        assertEquals(3, studentScore.getSessionScores().get(1).getSessionNumber());

        // 3. getClassStatistics
        ClassScoreStatistics stats = attendanceScoreService.getClassStatistics("10");
        assertEquals(2, stats.getSessionStatistics().size());
        assertEquals(1, stats.getSessionStatistics().get(0).getSessionNumber());
        assertEquals(3, stats.getSessionStatistics().get(1).getSessionNumber());
    }
}