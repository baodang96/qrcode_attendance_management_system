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

/**
 * Bộ kiểm thử đơn vị (Unit Test) cho SessionService xoay quanh các quy tắc gắn kết buổi học (CourseLesson):
 * kiểm soát khung giờ tạo mã QR, giới hạn thời gian hết hạn theo cuối buổi học, quy tắc gia hạn đi trễ 1 lần
 * trong vòng 1 giờ, chống lỗ hổng phân quyền IDOR giữa các giảng viên và kiểm tra tra cứu QR/PIN không fallback.
 *
 * @author baodang96
 */
@ExtendWith(MockitoExtension.class)
class SessionServiceLessonRulesTest {

    // Hằng số lưu múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh) dùng để thiết lập đồng hồ kiểm thử
    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu phiên điểm danh QR
    @Mock private ClassSessionRepository sessionRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu lớp học phần
    @Mock private CourseRepository courseRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu người dùng (giảng viên)
    @Mock private UserRepository userRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu bản ghi điểm danh
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu đăng ký lớp học phần
    @Mock private StudentEnrollmentRepository enrollmentRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu lịch buổi học
    @Mock private CourseLessonRepository lessonRepository;
    // Đối tượng giả lập (Mock) cho repository thao tác dữ liệu khung tiết học chuẩn
    @Mock private StudyPeriodRepository studyPeriodRepository;

    // Đối tượng CourseLessonService thật (dùng đồng hồ giả lập) hỗ trợ kiểm tra khung giờ tiết học cho SessionService
    private CourseLessonService courseLessonService;
    // Đối tượng SessionService cần được kiểm thử các quy tắc tạo, gia hạn, đóng và tra cứu phiên QR
    private SessionService sessionService;

    // Thực thể lớp học phần mẫu đang hoạt động do giảng viên chính phụ trách
    private Course course;
    // Thực thể giảng viên chính phụ trách lớp học phần (ID = 2L)
    private User lecturer;
    // Thực thể giảng viên khác không phụ trách lớp học phần (ID = 99L) dùng để kiểm thử chống IDOR
    private User otherLecturer;
    // Thực thể Buổi 1 diễn ra ngày 10/09/2026 từ Tiết 1 đến Tiết 3 (khung giờ 06:30 - 09:00)
    private CourseLesson lesson1; // 2026-09-10, Tiết 1-3 (06:30 - 09:00)

    /**
     * Khởi tạo dữ liệu và các đối tượng service trước mỗi bài kiểm thử:
     * Dựng CourseLessonService với đồng hồ mặc định lúc 07:00 ngày 10/09/2026 và tiêm vào SessionService;
     * khởi tạo Môn học, Giảng viên phụ trách, Giảng viên khác, Lớp học phần và Buổi học 1 (06:30 - 09:00).
     *
     * @author baodang96
     */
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

        // Thực thể môn học Lập Trình Web dùng để gắn cho lớp học phần mẫu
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

    /**
     * Hàm tiện ích tạo mốc thời gian Instant từ năm, tháng, ngày, giờ, phút theo múi giờ Việt Nam.
     *
     * @param y  năm của mốc thời gian
     * @param m  tháng của mốc thời gian
     * @param d  ngày của mốc thời gian
     * @param hh giờ trong ngày (0-23)
     * @param mm phút trong giờ (0-59)
     * @return đối tượng Instant tương ứng với thời điểm truyền vào theo múi giờ Việt Nam
     * @author baodang96
     */
    private static Instant vnInstant(int y, int m, int d, int hh, int mm) {
        return ZonedDateTime.of(LocalDate.of(y, m, d), LocalTime.of(hh, mm), VN).toInstant();
    }

    /**
     * Hàm tiện ích thay đổi đồng hồ cố định bên trong courseLessonService tới một thời điểm cụ thể
     * để giả lập việc giảng viên thao tác trước, trong hoặc sau khung giờ buổi học.
     *
     * @param y  năm cần đặt cho đồng hồ kiểm thử
     * @param m  tháng cần đặt cho đồng hồ kiểm thử
     * @param d  ngày cần đặt cho đồng hồ kiểm thử
     * @param hh giờ cần đặt cho đồng hồ kiểm thử
     * @param mm phút cần đặt cho đồng hồ kiểm thử
     * @author baodang96
     */
    private void setTime(int y, int m, int d, int hh, int mm) {
        courseLessonService.setClock(Clock.fixed(vnInstant(y, m, d, hh, mm), VN));
    }

    /**
     * Kiểm tra quy tắc chặn tạo phiên điểm danh QR khi thời điểm hiện tại nằm ngoài khung giờ buổi học (06:30 - 09:00):
     * Thử gọi createSession lúc 06:29 (trước giờ học) và lúc 09:01 (sau giờ học), xác nhận cả hai lần đều ném
     * ngoại lệ IllegalStateException và không lưu bất kỳ phiên nào xuống DB.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Chặn tạo mã QR ngoài giờ buổi học (trước 06:30 và sau 09:00)")
    void blockCreateQrOutsideLessonTime() {
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(eq(10L), eq(LocalDate.of(2026, 9, 10))))
                .thenReturn(List.of(lesson1));
        when(lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(10L))
                .thenReturn(List.of(lesson1));

        // Yêu cầu tạo phiên điểm danh cho lớp ID "10" với thời hạn hiệu lực QR là 15 phút
        CreateSessionRequest req = new CreateSessionRequest("10", 15);

        // Trước giờ học: 06:29
        setTime(2026, 9, 10, 6, 29);
        // Ngoại lệ bắt được khi giảng viên bấm tạo mã QR sớm hơn giờ bắt đầu tiết học 1 phút
        IllegalStateException beforeEx = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(req, "2"));
        assertTrue(beforeEx.getMessage().contains("Chỉ được phép tạo mã QR trong thời gian tiết học"));
        assertTrue(beforeEx.getMessage().contains("Buổi 1"));

        // Sau giờ học: 09:01
        setTime(2026, 9, 10, 9, 1);
        // Ngoại lệ bắt được khi giảng viên bấm tạo mã QR sau khi khung giờ buổi học đã kết thúc
        IllegalStateException afterEx = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(req, "2"));
        assertTrue(afterEx.getMessage().contains("Chỉ được phép tạo mã QR trong thời gian tiết học"));

        verify(sessionRepository, never()).save(any());
    }

    /**
     * Kiểm tra luồng tạo mã QR thành công khi giảng viên thao tác đúng trong khung giờ buổi học (lúc 07:00):
     * Xác nhận SessionResponse trả về được gắn đúng lessonId (100L), lessonOrder (1), ngày học, tiết bắt đầu/kết thúc,
     * khung giờ bắt đầu/kết thúc ("06:30" - "09:00") và thời điểm hết hạn QR đúng sau 15 phút (07:15).
     *
     * @author baodang96
     */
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
            // Đối tượng phiên điểm danh được truyền vào hàm save, gán giả lập ID = 500L trước khi trả về
            ClassSession s = inv.getArgument(0);
            s.setId(500L);
            return s;
        });
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(500L)).thenReturn(0L);

        // Phản hồi thông tin phiên điểm danh vừa được khởi tạo thành công trong khung giờ buổi học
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

    /**
     * Kiểm tra cơ chế tự động cắt ngắn thời điểm hết hạn mã QR (qrExpiresAt) để không vượt quá giờ kết thúc buổi học:
     * Khi tạo mã lúc 08:50 với thời hạn yêu cầu 30 phút (lẽ ra là 09:20), hệ thống phải giới hạn qrExpiresAt về đúng 09:00.
     *
     * @author baodang96
     */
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
            // Đối tượng phiên điểm danh được truyền vào hàm save, gán giả lập ID = 501L
            ClassSession s = inv.getArgument(0);
            s.setId(501L);
            return s;
        });
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(Collections.emptyList());
        when(attendanceRecordRepository.countVerifiedBySessionId(501L)).thenReturn(0L);

        // Yêu cầu 30 phút -> phải bị cắt về 09:00
        // Phản hồi phiên điểm danh sau khi đã tự động giới hạn thời gian hết hạn QR theo giờ kết thúc buổi học
        SessionResponse res = sessionService.createSession(new CreateSessionRequest("10", 30), "2");
        assertEquals(vnInstant(2026, 9, 10, 9, 0), res.getQrExpiresAt());
    }

    /**
     * Kiểm tra quy tắc mỗi buổi học chỉ được phép tạo duy nhất 1 phiên mã QR:
     * Khi sessionRepository.existsByLessonId(100L) trả về true, gọi createSession lần thứ 2 trong cùng buổi học
     * sẽ bị chặn bằng ngoại lệ IllegalStateException.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Chặn tạo mã QR lần 2 trong cùng 1 buổi học")
    void blockDuplicateQrInSameLesson() {
        setTime(2026, 9, 10, 7, 30);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(2L)).thenReturn(Optional.of(lecturer));
        when(lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(10L, LocalDate.of(2026, 9, 10)))
                .thenReturn(List.of(lesson1));
        when(sessionRepository.existsByLessonId(100L)).thenReturn(true);

        // Ngoại lệ bắt được khi giảng viên cố tạo thêm mã QR thứ hai cho cùng một buổi học
        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.createSession(new CreateSessionRequest("10", 15), "2"));
        assertTrue(ex.getMessage().contains("Mỗi buổi học chỉ được tạo 1 mã duy nhất"));
        verify(sessionRepository, never()).save(any());
    }

    /**
     * Kiểm tra luồng gia hạn điểm danh đi trễ (reopenSession) thành công ở lần đầu tiên:
     * Phiên tạo lúc 07:00, hết hạn lúc 07:10, gọi gia hạn 30 phút vào lúc 07:40; xác nhận phiên chuyển sang
     * trạng thái REOPENED, sinh qrToken mới, ghi nhận reopenedAt = 07:40 và cắt qrExpiresAt về mốc +1 giờ từ startedAt (08:00).
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Gia hạn đi trễ thành công lần 1 trong thời gian buổi học và trong vòng 1 giờ từ startedAt")
    void reopenSuccessFirstTimeWithinLessonAnd1Hour() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 07:00, hết hạn lúc 07:10. Gia hạn lúc 07:40 (< 08:00 và <= 09:00)
        setTime(2026, 9, 10, 7, 40);
        // Phiên điểm danh đã hết hạn lần đầu (EXPIRED) và chưa từng sử dụng lượt gia hạn nào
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
        // Phản hồi thông tin phiên điểm danh sau khi gia hạn đi trễ thành công
        SessionResponse res = sessionService.reopenSession("500", new ReopenSessionRequest(30), "2");

        assertEquals("REOPENED", res.getStatus());
        assertTrue(res.isHasReopened());
        assertEquals(vnInstant(2026, 9, 10, 7, 40), res.getReopenedAt());
        assertEquals(vnInstant(2026, 9, 10, 8, 0), res.getQrExpiresAt());
        assertNotEquals("old-token", res.getQrToken());
    }

    /**
     * Kiểm tra quy tắc giới hạn tối đa 1 lần gia hạn cho mỗi phiên điểm danh:
     * Khi phiên đã có reopenedAt khác null, gọi reopenSession lần thứ 2 sẽ bị từ chối với ngoại lệ IllegalStateException.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Chặn gia hạn lần 2 khi buổi học đã từng sử dụng lượt gia hạn")
    void blockSecondReopenAttempt() {
        setTime(2026, 9, 10, 7, 50);
        // Phiên điểm danh đã từng được gia hạn một lần vào lúc 07:30 (reopenedAt khác null)
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "token-2", vnInstant(2026, 9, 10, 7, 45));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);
        session.setReopenedAt(vnInstant(2026, 9, 10, 7, 30));

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        // Ngoại lệ bắt được khi giảng viên cố gắng gia hạn phiên điểm danh lần thứ hai
        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertTrue(ex.getMessage().contains("chỉ được gia hạn 1 lần duy nhất"));
    }

    /**
     * Kiểm tra quy tắc chặn gia hạn khi đã quá 1 giờ kể từ thời điểm tạo mã ban đầu (startedAt),
     * ngay cả khi thời điểm hiện tại vẫn còn nằm trong khung giờ buổi học (startedAt = 06:30, thử gia hạn lúc 07:35
     * khi buổi học kéo dài tới 09:00), đồng thời xác nhận phiên tự động chuyển sang trạng thái CLOSED.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Chặn gia hạn khi đã quá 1 giờ kể từ startedAt (dù vẫn trong thời gian buổi học)")
    void blockReopenAfter1HourSinceStartedAt() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 06:30 -> mốc +1h là 07:30. Thử gia hạn lúc 07:35 (vẫn trong buổi học!)
        setTime(2026, 9, 10, 7, 35);
        // Phiên điểm danh bắt đầu lúc 06:30, tới 07:35 đã vượt quá cửa sổ 1 giờ cho phép gia hạn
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

        // Ngoại lệ bắt được do quá thời hạn 1 giờ kể từ thời điểm mở phiên điểm danh đầu tiên
        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertTrue(ex.getMessage().contains("1 giờ"));
        assertEquals(SessionStatus.CLOSED, session.getStatus());
    }

    /**
     * Kiểm tra quy tắc H1: chặn gia hạn khi đã vượt quá giờ kết thúc của buổi học (startedAt = 08:40, thử gia hạn lúc 09:05,
     * chưa quá 1 giờ từ startedAt nhưng đã qua mốc 09:00 kết thúc buổi học), xác nhận phiên chuyển sang CLOSED
     * và thông báo lỗi nêu đúng nguyên nhân "Buổi học đã kết thúc".
     *
     * @author baodang96
     */
    @Test
    @DisplayName("H1: Chặn gia hạn khi đã quá giờ kết thúc buổi học và báo đúng nguyên nhân 'Buổi học đã kết thúc'")
    void blockReopenAfterLessonEndTime() {
        // Buổi học 06:30 - 09:00. Tạo mã lúc 08:40 (hết hạn 08:50). Thử gia hạn lúc 09:05 (< 09:40 nhưng > 09:00!)
        setTime(2026, 9, 10, 9, 5);
        // Phiên điểm danh được tạo gần cuối buổi (08:40) và được yêu cầu gia hạn sau khi buổi học đã kết thúc (09:05)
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

        // Ngoại lệ bắt được khi cố gia hạn sau giờ kết thúc buổi học kèm thông điệp nguyên nhân chính xác
        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "2"));
        assertEquals(SessionStatus.CLOSED, session.getStatus());
        assertTrue(ex.getMessage().contains("Buổi học đã kết thúc"),
                "Thông báo lỗi sai nguyên nhân! Mong đợi chứa 'Buổi học đã kết thúc' nhưng nhận được: " + ex.getMessage());
    }

    // ==================== C1: CHỐNG IDOR (QUYỀN SỞ HỮU GIẢNG VIÊN) ====================

    /**
     * Kiểm tra bảo mật C1 (chống IDOR) trên thao tác createSession:
     * Chặn giảng viên khác (ID = "99") tạo phiên điểm danh trên lớp học phần do giảng viên ID = "2" phụ trách,
     * ném ngoại lệ AccessDeniedException và không lưu phiên vào DB.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi createSession trên lớp không phụ trách")
    void blockCreateSessionByOtherLecturer() {
        setTime(2026, 9, 10, 7, 0);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(userRepository.findById(99L)).thenReturn(Optional.of(otherLecturer));

        // Ngoại lệ từ chối truy cập bắt được khi giảng viên không phụ trách lớp gọi tạo phiên QR
        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.createSession(new CreateSessionRequest("10", 15), "99"));
        assertTrue(ex.getMessage().contains("không phải giảng viên phụ trách"));
        verify(sessionRepository, never()).save(any());
    }

    /**
     * Kiểm tra bảo mật C1 (chống IDOR) trên thao tác reopenSession:
     * Chặn giảng viên khác (ID = "99") gia hạn phiên điểm danh thuộc quyền sở hữu của giảng viên ID = "2",
     * ném ngoại lệ AccessDeniedException.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi reopenSession trên phiên của người khác")
    void blockReopenSessionByOtherLecturer() {
        setTime(2026, 9, 10, 7, 40);
        // Phiên điểm danh đã hết hạn thuộc về giảng viên chính (ID = 2L)
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "old-token", vnInstant(2026, 9, 10, 7, 10));
        session.setId(500L);
        session.setLesson(lesson1);
        session.setStatus(SessionStatus.EXPIRED);

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        // Ngoại lệ từ chối truy cập bắt được khi giảng viên khác cố gia hạn phiên không phải của mình
        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.reopenSession("500", new ReopenSessionRequest(10), "99"));
        assertTrue(ex.getMessage().contains("không có quyền gia hạn"));
        verify(sessionRepository, never()).save(any());
    }

    /**
     * Kiểm tra bảo mật C1 (chống IDOR) trên thao tác closeSession:
     * Chặn giảng viên khác (ID = "99") đóng phiên điểm danh đang hoạt động của giảng viên ID = "2",
     * ném ngoại lệ AccessDeniedException.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C1 IDOR: Chặn giảng viên khác gọi closeSession trên phiên của người khác")
    void blockCloseSessionByOtherLecturer() {
        // Phiên điểm danh đang hoạt động (ACTIVE) do giảng viên chính (ID = 2L) tạo ra
        ClassSession session = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "tok-1", vnInstant(2026, 9, 10, 7, 15));
        session.setId(500L);
        session.setStatus(SessionStatus.ACTIVE);

        when(sessionRepository.findById(500L)).thenReturn(Optional.of(session));

        // Ngoại lệ từ chối truy cập bắt được khi giảng viên khác gọi đóng phiên của giảng viên phụ trách
        AccessDeniedException ex = assertThrows(AccessDeniedException.class,
                () -> sessionService.closeSession("500", "99"));
        assertTrue(ex.getMessage().contains("không có quyền đóng phiên"));
        verify(sessionRepository, never()).save(any());
    }

    // ==================== C3: FIND BY QR TOKEN / PIN KHÔNG FALLBACK ====================

    /**
     * Kiểm tra bảo mật C3 trên phương thức findByQrToken với chuỗi QR không tồn tại:
     * Xác nhận hệ thống ném ngay ngoại lệ ResourceNotFoundException thay vì tự động fallback sang phiên khác.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C3: findByQrToken với mã QR sai bị từ chối bằng ResourceNotFoundException, không fallback sang phiên khác")
    void rejectWrongQrTokenWithoutFallback() {
        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findByQrToken("wrong-qr-token")).thenReturn(Optional.empty());

        // Ngoại lệ không tìm thấy tài nguyên khi tra cứu bằng chuỗi qrToken không tồn tại trong DB
        ResourceNotFoundException ex = assertThrows(ResourceNotFoundException.class,
                () -> sessionService.findByQrToken("wrong-qr-token"));
        assertTrue(ex.getMessage().contains("không hợp lệ"));
    }

    /**
     * Kiểm tra bảo mật C3 trên phương thức findByQrToken khi sinh viên nhập sai mã PIN (tiền tố "PIN_"):
     * Dù trên hệ thống đang có một phiên ACTIVE khác, nếu mã PIN không khớp với mã PIN sinh ra từ token của phiên đó
     * thì bắt buộc phải từ chối bằng ngoại lệ SessionExpiredException, tuyệt đối không fallback sang phiên ACTIVE kia.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C3: findByQrToken với mã PIN sai bị từ chối bằng SessionExpiredException dù có phiên ACTIVE khác")
    void rejectWrongPinWithoutFallbackToOtherActiveSession() {
        // Phiên điểm danh đang ACTIVE khác tồn tại đồng thời trong hệ thống dùng để bẫy lỗi fallback sai
        ClassSession otherActiveSession = new ClassSession(course, lecturer,
                vnInstant(2026, 9, 10, 7, 0), "real-active-token-123", vnInstant(2026, 9, 10, 7, 30));
        otherActiveSession.setId(600L);
        otherActiveSession.setStatus(SessionStatus.ACTIVE);

        // Mã PIN 6 chữ số thật được tính toán từ token của phiên đang ACTIVE
        String realPin = SessionService.generatePinFromToken("real-active-token-123");
        // Mã PIN sai khác hoàn toàn với realPin dùng để giả lập sinh viên nhập sai mã PIN
        String wrongPin = realPin.equals("000000") ? "999999" : "000000";

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findAll()).thenReturn(List.of(otherActiveSession));

        // Ngoại lệ bắt được khi tra cứu bằng mã PIN không khớp với bất kỳ phiên đang mở nào
        SessionExpiredException ex = assertThrows(SessionExpiredException.class,
                () -> sessionService.findByQrToken("PIN_" + wrongPin));
        assertTrue(ex.getMessage().contains("Mã PIN không đúng"));
    }

    /**
     * Kiểm tra bảo mật C3 trên phương thức findByQrToken khi đầu vào là null hoặc chuỗi chỉ chứa khoảng trắng:
     * Xác nhận hệ thống từ chối cả hai trường hợp bằng ngoại lệ ResourceNotFoundException.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("C3: findByQrToken với mã QR rỗng/null bị từ chối")
    void rejectBlankOrNullQrToken() {
        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());

        assertThrows(ResourceNotFoundException.class, () -> sessionService.findByQrToken(null));
        assertThrows(ResourceNotFoundException.class, () -> sessionService.findByQrToken("   "));
    }
}
