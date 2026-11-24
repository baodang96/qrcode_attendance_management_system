package com.example.attendance.service;

import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.ReopenSessionRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.exception.SessionExpiredException;
import com.example.attendance.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.*;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SessionServiceLessonRulesTest {

    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    @Mock private ClassSessionRepository sessionRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private UserRepository userRepository;
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    @Mock private StudentEnrollmentRepository enrollmentRepository;
    @Mock private CourseLessonRepository lessonRepository;
    @Mock private StudyPeriodRepository studyPeriodRepository;

    private CourseLessonService courseLessonService;
    private SessionService sessionService;

    private Course course;
    private User lecturer;
    private User otherLecturer;
    private CourseLesson lesson1; // 2026-09-10, Tiết 1-3 (06:30 - 09:00)

    @BeforeEach
    void setUp() {
        courseLessonService = new CourseLessonService(
                lessonRepository,
                studyPeriodRepository,
                courseRepository,
                sessionRepository,
                attendanceRecordRepository,
                enrollmentRepository,
                Clock.fixed(vnInstant(2026, 9, 10, 7, 0), VN)
        );
        sessionService = new SessionService(
                sessionRepository,
                courseRepository,
                userRepository,
                attendanceRecordRepository,
                enrollmentRepository,
                null,
                courseLessonService
        );

        Subject subject = new Subject();
        subject.setId(1L);
        subject.setCode("CS201");
        subject.setName("Lập Trình Web");

        lecturer = new User();
        lecturer.setId(2L);
        lecturer.setName("TS. Nguyễn Văn A");
        lecturer.setRole(Role.LECTURER);

        otherLecturer = new User();
        otherLecturer.setId(99L);
        otherLecturer.setName("TS. Trần Văn B");
        otherLecturer.setRole(Role.LECTURER);

        course = new Course();
        course.setId(10L);
        course.setName("DHKTPM17A - Nhóm 1");
        course.setSubject(subject);
        course.setLecturer(lecturer);
        course.setTotalSessions(10);
        course.setTotalPeriods(30);
        course.setIsActive(true);
        course.setStatus(true);

        lesson1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);
        lesson1.setId(100L);
    }

    private static Instant vnInstant(int y, int m, int d, int hh, int mm) {
        return ZonedDateTime.of(LocalDate.of(y, m, d), LocalTime.of(hh, mm), VN).toInstant();
    }

    private void setTime(int y, int m, int d, int hh, int mm) {
        courseLessonService.setClock(Clock.fixed(vnInstant(y, m, d, hh, mm), VN));
    }

    @Test
    @DisplayName("Chặn tạo mã QR ngoài giờ buổi học (trước 06:30 và sau 09:00)")
    void blockCreateQrOutsideLessonTime() {
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(eq(10L), eq(LocalDate.of(2026, 9, 10))))
                .thenReturn(List.of(lesson1));
        when(lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(10L))
                .thenReturn(List.of(lesson1));

        CreateSessionRequest req = new CreateSessionRequest("10", 15);

        // Trước giờ học: 06:29
        setTime(2026, 9, 10, 6, 29);
        IllegalStateException beforeEx = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(req, "2"));
        assertTrue(beforeEx.getMessage().contains("Chỉ được phép tạo mã QR trong thời gian tiết học"));
        assertTrue(beforeEx.getMessage().contains("Buổi 1"));

        // Sau giờ học: 09:01
        setTime(2026, 9, 10, 9, 1);
        IllegalStateException afterEx = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(req, "2"));
        assertTrue(afterEx.getMessage().contains("Chỉ được phép tạo mã QR trong thời gian tiết học"));

        verify(sessionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Cho phép tạo mã QR trong khung giờ buổi học và gắn đúng lesson_id")
    void allowCreateQrWithinLessonTimeAndAttachLesson() {
        setTime(2026, 9, 10, 7, 0); // Trong khung 06:30 - 09:00
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(10L, LocalDate.of(2026, 9, 10)))
                .thenReturn(List.of(lesson1));
        when(sessionRepository.existsByLessonId(100L)).thenReturn(false);
        when(sessionRepository.save(any(ClassSession.class))).thenAnswer(inv -> {
            ClassSession s = inv.getArgument(0);
            s.setId(500L);
            return s;
        });
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(500L)).thenReturn(0L);

        SessionResponse res = sessionService.createSession(new CreateSessionRequest("10", 15), "2");

        assertEquals("500", res.getId());
        assertEquals(100L, res.getLessonId());
        assertEquals(1, res.getLessonOrder());
        assertEquals("2026-09-10", res.getLessonDate());
        assertEquals(1, res.getStartPeriod());
        assertEquals(3, res.getEndPeriod());
        assertEquals("06:30", res.getLessonStartTime());
        assertEquals("09:00", res.getLessonEndTime());
        assertEquals(vnInstant(2026, 9, 10, 7, 15), res.getQrExpiresAt());
    }

    @Test
    @DisplayName("Giới hạn qrExpiresAt không vượt quá giờ kết thúc buổi học")
    void capQrExpiryAtLessonEnd() {
        setTime(2026, 9, 10, 8, 50); // Còn 10 phút nữa hết buổi (09:00)
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(10L, LocalDate.of(2026, 9, 10)))
                .thenReturn(List.of(lesson1));
        when(sessionRepository.existsByLessonId(100L)).thenReturn(false);
        when(sessionRepository.save(any(ClassSession.class))).thenAnswer(inv -> {
            ClassSession s = inv.getArgument(0);
            s.setId(501L);
            return s;
        });
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(501L)).thenReturn(0L);

        // Yêu cầu 30 phút -> phải bị cắt về 09:00
        SessionResponse res = sessionService.createSession(new CreateSessionRequest("10", 30), "2");
        assertEquals(vnInstant(2026, 9, 10, 9, 0), res.getQrExpiresAt());
    }

    @Test
    @DisplayName("Chặn tạo mã QR lần 2 trong cùng 1 buổi học")
    void blockDuplicateQrInSameLesson() {
        setTime(2026, 9, 10, 7, 30);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(10L, LocalDate.of(2026, 9, 10)))
                .thenReturn(List.of(lesson1));
        when(sessionRepository.existsByLessonId(100L)).thenReturn(true);

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(new CreateSessionRequest("10", 15), "2"));
        assertTrue(ex.getMessage().contains("Mỗi buổi học chỉ được tạo 1 mã duy nhất"));
        verify(sessionRepository, never()).save(any());
    }

    @Test
    @DisplayName("Gia hạn đi trễ thành công lần 1 trong thời gian buổi học và trong vòng 1 giờ từ startedAt")
    void reopenSuccessFirstTimeWithinLessonAnd1Hour() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 07:00, hết hạn lúc 07:10. Gia hạn lúc 07:40 (< 08:00 và <= 09:00)
        setTime(2026, 9, 10, 7, 40);
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "old-token", vnInstant(2026, 9, 10, 7, 10));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);
        session.setOriginalExpiredAt(vnInstant(2026, 9, 10, 7, 10));

        when(sessionRepository.findByStatus(SessionStatus.ACTIVE)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.REOPENED)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.EXPIRED)).thenReturn(List.of(session));
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));
        when(sessionRepository.save(any(ClassSession.class))).thenAnswer(inv -> inv.getArgument(0));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(500L)).thenReturn(0L);

        // Yêu cầu gia hạn 30 phút (07:40 + 30p = 08:10) -> phải bị cắt về mốc +1h (08:00)
        SessionResponse res = sessionService.reopenSession("500", new ReopenSessionRequest(30), "2");

        assertEquals("REOPENED", res.getStatus());
        assertTrue(res.isHasReopened());
        assertEquals(vnInstant(2026, 9, 10, 7, 40), res.getReopenedAt());
        assertEquals(vnInstant(2026, 9, 10, 8, 0), res.getQrExpiresAt());
        assertNotEquals("old-token", res.getQrToken());
    }

    @Test
    @DisplayName("Chặn gia hạn lần 2 khi buổi học đã từng sử dụng lượt gia hạn")
    void blockSecondReopenAttempt() {
        setTime(2026, 9, 10, 7, 50);
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "token-2", vnInstant(2026, 9, 10, 7, 45));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);
        session.setReopenedAt(vnInstant(2026, 9, 10, 7, 30));

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertTrue(ex.getMessage().contains("chỉ được gia hạn 1 lần duy nhất"));
    }

    @Test
    @DisplayName("Chặn gia hạn khi đã quá 1 giờ kể từ startedAt (dù vẫn trong thời gian buổi học)")
    void blockReopenAfter1HourSinceStartedAt() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 06:30 -> mốc +1h là 07:30. Thử gia hạn lúc 07:35 (vẫn trong buổi học!)
        setTime(2026, 9, 10, 7, 35);
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 6, 30), "old-token", vnInstant(2026, 9, 10, 6, 45));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);

        when(sessionRepository.findByStatus(SessionStatus.ACTIVE)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.REOPENED)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.EXPIRED)).thenReturn(List.of(session));
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));
        when(sessionRepository.save(any(ClassSession.class))).thenAnswer(inv -> inv.getArgument(0));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertTrue(ex.getMessage().contains("1 giờ"));
        assertEquals(SessionStatus.CLOSED, session.getStatus());
    }

    @Test
    @DisplayName("H1: Chặn gia hạn khi đã quá giờ kết thúc buổi học và báo đúng nguyên nhân 'Buổi học đã kết thúc'")
    void blockReopenAfterLessonEndTime() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 08:40 (hết hạn 08:50). Thử gia hạn lúc 09:05 (< 09:40 nhưng > 09:00!)
        setTime(2026, 9, 10, 9, 5);
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 8, 40), "old-token", vnInstant(2026, 9, 10, 8, 50));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);

        when(sessionRepository.findByStatus(SessionStatus.ACTIVE)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.REOPENED)).thenReturn(Collections.emptyList());
        when(sessionRepository.findByStatus(SessionStatus.EXPIRED)).thenReturn(List.of(session));
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));
        when(sessionRepository.save(any(ClassSession.class))).thenAnswer(inv -> inv.getArgument(0));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertEquals(SessionStatus.CLOSED, session.getStatus());
        assertTrue(ex.getMessage().contains("Buổi học đã kết thúc"),
                "Thông báo lỗi sai nguyên nhân! Mong đợi chứa 'Buổi học đã kết thúc' nhưng nhận được: " + ex.getMessage());
    }

    // ==================== C1: CHỐNG IDOR (QUYỀN SỞ HỮU GIẢNG VIÊN) ====================

    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi createSession trên lớp không phụ trách")
    void blockCreateSessionByOtherLecturer() {
        setTime(2026, 9, 10, 7, 0);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(99L)).thenReturn(Optional.of(otherLecturer));

        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.createSession(new CreateSessionRequest("10", 15), "99"));
        assertTrue(ex.getMessage().contains("không phải giảng viên phụ trách"));
        verify(sessionRepository, never()).save(any());
    }

    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi reopenSession trên phiên của người khác")
    void blockReopenSessionByOtherLecturer() {
        setTime(2026, 9, 10, 7, 40);
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "old-token", vnInstant(2026, 9, 10, 7, 10));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "99"));
        assertTrue(ex.getMessage().contains("không có quyền gia hạn"));
        verify(sessionRepository, never()).save(any());
    }

    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi closeSession trên phiên của người khác")
    void blockCloseSessionByOtherLecturer() {
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "tok-1", vnInstant(2026, 9, 10, 7, 15));
        session.setId(500L);
        session.setStatus(SessionStatus.ACTIVE);

        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.closeSession("500", "99"));
        assertTrue(ex.getMessage().contains("không có quyền đóng phiên"));
        verify(sessionRepository, never()).save(any());
    }

    // ==================== C3: FIND BY QR TOKEN / PIN KHÔNG FALLBACK ====================

    @Test
    @DisplayName("C3: findByQrToken với mã QR sai bị từ chối bằng ResourceNotFoundException, không fallback sang phiên khác")
    void rejectWrongQrTokenWithoutFallback() {
        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findByQrToken("wrong-qr-token")).thenReturn(Optional.empty());

        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> sessionService.findByQrToken("wrong-qr-token"));
        assertTrue(ex.getMessage().contains("không hợp lệ"));
    }

    @Test
    @DisplayName("C3: findByQrToken với mã PIN sai bị từ chối bằng SessionExpiredException dù có phiên ACTIVE khác")
    void rejectWrongPinWithoutFallbackToOtherActiveSession() {
        ClassSession otherActiveSession = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "real-active-token-123", vnInstant(2026, 9, 10, 7, 30));
        otherActiveSession.setId(600L);
        otherActiveSession.setStatus(SessionStatus.ACTIVE);

        String realPin = SessionService.generatePinFromToken("real-active-token-123");
        String wrongPin = realPin.equals("000000") ? "999999" : "000000";

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findAll()).thenReturn(List.of(otherActiveSession));

        SessionExpiredException ex = assertThrows(SessionExpiredException.class,
                () -> sessionService.findByQrToken("PIN_" + wrongPin));
        assertTrue(ex.getMessage().contains("Mã PIN không đúng"));
    }

    @Test
    @DisplayName("C3: findByQrToken với mã QR rỗng/null bị từ chối")
    void rejectBlankOrNullQrToken() {
        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());

        assertThrows(ResourceNotFoundException.class, () -> sessionService.findByQrToken(null));
        assertThrows(ResourceNotFoundException.class, () -> sessionService.findByQrToken("   "));
    }
}