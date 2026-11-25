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

/**
 * Bộ kiểm thử đơn vị (Unit Test) kiểm chứng việc giữ nguyên thứ tự buổi học (lessonOrder),
 * quy tắc sắp xếp phiên điểm danh và ngưỡng cảnh báo cấm thi trong ReportService và AttendanceScoreService.
 *
 * @author baodang96
 */
@ExtendWith(MockitoExtension.class)
class ReportAndScoreLessonOrderTest {

    // Đối tượng giả lập (Mock) cho repository truy vấn thông tin lớp học phần
    @Mock private CourseRepository courseRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn các phiên điểm danh của lớp
    @Mock private ClassSessionRepository sessionRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn và đếm bản ghi điểm danh hợp lệ
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn danh sách sinh viên đăng ký lớp học phần
    @Mock private StudentEnrollmentRepository enrollmentRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn cấu hình thang điểm chuyên cần của lớp
    @Mock private AttendanceScoreConfigRepository configRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn điểm chuyên cần chi tiết theo từng phiên
    @Mock private AttendanceScoreRepository scoreRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn thông tin người dùng (sinh viên, giảng viên)
    @Mock private UserRepository userRepository;

    // Đối tượng service tổng hợp báo cáo chuyên cần cần kiểm thử
    private ReportService reportService;
    // Đối tượng service tính toán điểm chuyên cần và thống kê lớp cần kiểm thử
    private AttendanceScoreService attendanceScoreService;

    // Thực thể lớp học phần mẫu (10 buổi, 30 tiết) dùng chung cho các kịch bản kiểm thử
    private Course course;
    // Thực thể giảng viên phụ trách các phiên điểm danh mẫu
    private User lecturer;
    // Thực thể sinh viên mẫu đăng ký trong lớp học phần
    private User student;
    // Thực thể phiên điểm danh gắn với Buổi 1 (ngày 10/09/2026)
    private ClassSession sessionLesson1;
    // Thực thể phiên điểm danh gắn với Buổi 3 (ngày 24/09/2026), trong khi Buổi 2 bị bỏ trống không tạo QR
    private ClassSession sessionLesson3; // Buổi 2 bỏ trống (không tạo QR)

    /**
     * Khởi tạo dữ liệu mẫu trước mỗi bài kiểm thử:
     * Tạo mới ReportService và AttendanceScoreService với các mock repository, đồng thời khởi tạo
     * Môn học, Lớp học phần (10 buổi), Giảng viên, Sinh viên và 2 phiên điểm danh đã đóng tương ứng
     * với Buổi 1 và Buổi 3 (giả lập trường hợp Buổi 2 không tạo mã QR).
     *
     * @author baodang96
     */
    @BeforeEach
    void setUp() {
        reportService = new ReportService(courseRepository, sessionRepository, attendanceRecordRepository, enrollmentRepository);
        attendanceScoreService = new AttendanceScoreService(
                configRepository, scoreRepository, courseRepository, sessionRepository,
                enrollmentRepository, attendanceRecordRepository, userRepository
        );

        // Thực thể môn học Lập Trình Web dùng để gắn vào lớp học phần mẫu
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

        // Thực thể lịch Buổi 1 diễn ra ngày 10/09/2026 (Tiết 1-3)
        CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);
        l1.setId(101L);
        // Buổi 2 (17/09) không tạo mã QR -> bỏ trống
        // Thực thể lịch Buổi 3 diễn ra ngày 24/09/2026 (Tiết 1-3)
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

    /**
     * Kiểm tra hàm getReportForClassGroup của ReportService khi lớp học có Buổi 2 bị bỏ trống (không tạo phiên QR):
     * Xác nhận báo cáo chỉ có 2 phiên nhưng vẫn giữ nguyên số thứ tự gốc từ thực thể buổi học là Buổi 1 và Buổi 3
     * (không bị đánh lại tuần tự thành Buổi 1 và Buổi 2).
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Báo cáo chuyên cần giữ nguyên lessonOrder (Buổi 1, Buổi 3) khi Buổi 2 bỏ trống không tạo QR")
    void reportPreservesLessonOrderWhenMiddleLessonSkipped() {
        // Bản ghi đăng ký lớp học phần của sinh viên mẫu dùng cho truy vấn báo cáo
        StudentEnrollment enrollment = new StudentEnrollment(course, student);
        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L)).thenReturn(List.of(sessionLesson1, sessionLesson3));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(enrollment));
        when(attendanceRecordRepository.countVerifiedBySessionId(1001L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedBySessionId(1003L)).thenReturn(1L);
        when(attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(3L, 10L)).thenReturn(2L);

        // Kết quả báo cáo chuyên cần trả về cho lớp học phần có ID "10"
        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(2, report.getTotalSessions());
        assertEquals(2, report.getSessions().size());
        assertEquals(1, report.getSessions().get(0).getLessonOrder());
        assertEquals("2026-09-10", report.getSessions().get(0).getLessonDate());
        assertEquals(3, report.getSessions().get(1).getLessonOrder(), "Buổi 3 không được bị xô lệch thành Buổi 2!");
        assertEquals("2026-09-24", report.getSessions().get(1).getLessonDate());
    }

    /**
     * Kiểm tra quy tắc L2 trong ReportService: khi danh sách phiên điểm danh từ DB trả về lộn xộn theo startedAt
     * và có cả phiên cũ không gắn buổi học (lesson == null), hệ thống phải ưu tiên sắp xếp tăng dần theo lessonOrder
     * (1, 2, 3) và đẩy các phiên có lesson null xuống cuối danh sách.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("L2: ReportService ưu tiên sắp xếp theo lessonOrder ASC (dù startedAt trả về ngược thứ tự), lesson null xuống cuối")
    void reportSortsSessionsByLessonOrderAsc() {
        // Thực thể lịch Buổi 2 bổ sung thêm để kiểm tra sắp xếp đủ bộ thứ tự 1, 2, 3
        CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 17), 3, 1);
        l2.setId(102L);
        // Phiên điểm danh đã đóng tương ứng với Buổi 2
        ClassSession sessionLesson2 = new ClassSession(course, lecturer,
                Instant.parse("2026-09-17T00:00:00Z"), "tok-2", Instant.parse("2026-09-17T00:15:00Z"));
        sessionLesson2.setId(1002L);
        sessionLesson2.setLesson(l2);
        sessionLesson2.setStatus(SessionStatus.CLOSED);

        // Phiên cũ không gắn lesson (lesson == null) -> phải bị đẩy xuống cuối
        // Phiên điểm danh kiểu cũ không liên kết với bất kỳ buổi học nào (lesson = null) dù có startedAt sớm nhất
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

        // Kết quả báo cáo chuyên cần sau khi sắp xếp lại thứ tự các phiên điểm danh
        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(4, report.getSessions().size());
        assertEquals(1, report.getSessions().get(0).getLessonOrder());
        assertEquals(2, report.getSessions().get(1).getLessonOrder());
        assertEquals(3, report.getSessions().get(2).getLessonOrder());
        assertNull(report.getSessions().get(3).getLessonOrder());
        assertEquals("1000", report.getSessions().get(3).getSessionId());
    }

    /**
     * Kiểm tra quy tắc L3 trong ReportService về cách đếm số lượng sinh viên thuộc diện cảnh báo cấm thi:
     * Với tổng 10 buổi và 3 phiên đã đóng, sinh viên đạt tỷ lệ an toàn đúng bằng 80% không bị cảnh báo,
     * sinh viên có tỷ lệ an toàn dưới 80% (70%) bị cảnh báo, và sinh viên có cờ examBanned = true luôn bị cảnh báo.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("L3: ReportService tính ngưỡng cảnh báo cấm thi < 80% (80% an toàn, <80% cảnh báo, examBanned luôn cảnh báo)")
    void reportWarningCountUsesBelow80PercentThreshold() {
        // Tổng môn học = 10 buổi; đã diễn ra 3 phiên CLOSED
        // Thực thể lịch Buổi 2 dùng để tạo đủ 3 phiên điểm danh đã đóng trên tổng 10 buổi của môn học
        CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 17), 3, 1);
        l2.setId(102L);
        // Phiên điểm danh đã đóng gắn với Buổi 2
        ClassSession sessionLesson2 = new ClassSession(course, lecturer,
                Instant.parse("2026-09-17T00:00:00Z"), "tok-2", Instant.parse("2026-09-17T00:15:00Z"));
        sessionLesson2.setId(1002L);
        sessionLesson2.setLesson(l2);
        sessionLesson2.setStatus(SessionStatus.CLOSED);

        // Sinh viên đi học 1/3 buổi (vắng 2/10 buổi, tỷ lệ tối đa còn đạt được đúng bằng 80% -> an toàn)
        User studentAt80 = new User(); studentAt80.setId(31L); studentAt80.setName("SV Đạt 80%");
        // Sinh viên vắng cả 3/3 buổi (vắng 3/10 buổi, tỷ lệ tối đa chỉ còn 70% nhỏ hơn 80% -> bị cảnh báo)
        User studentAt70 = new User(); studentAt70.setId(32L); studentAt70.setName("SV Dưới 80%");
        // Sinh viên đã bị đánh dấu cấm thi trực tiếp trên bản ghi đăng ký lớp học phần
        User studentBanned = new User(); studentBanned.setId(33L); studentBanned.setName("SV Bị Cấm Thi");

        // Bản ghi đăng ký lớp học phần của sinh viên đạt ngưỡng an toàn 80%
        StudentEnrollment e1 = new StudentEnrollment(course, studentAt80);
        // Bản ghi đăng ký lớp học phần của sinh viên rơi xuống mức 70% (dưới ngưỡng 80%)
        StudentEnrollment e2 = new StudentEnrollment(course, studentAt70);
        // Bản ghi đăng ký lớp học phần của sinh viên có cờ cấm thi examBanned = true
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

        // Báo cáo chuyên cần của lớp chứa tổng sĩ số và số lượng sinh viên bị cảnh báo cấm thi
        ReportResponse report = reportService.getReportForClassGroup("10");

        assertEquals(3, report.getTotalEnrolled());
        assertEquals(2, report.getWarningStudentCount(),
                "Chỉ SV 70% và SV examBanned=true bị cảnh báo; SV đúng mốc 80% phải an toàn!");
    }

    /**
     * Kiểm tra đồng thời 3 phương thức tính điểm và thống kê trong AttendanceScoreService
     * (getScoresForClassGroup, getScoresForStudentInClass và getClassStatistics) khi Buổi 2 không tạo QR:
     * Xác nhận thuộc tính sessionNumber trong kết quả điểm và thống kê vẫn bảo toàn đúng số thứ tự Buổi 1 và Buổi 3.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Điểm chuyên cần & thống kê lớp giữ nguyên số thứ tự Buổi 1 và Buổi 3 khi Buổi 2 bỏ trống")
    void attendanceScoresPreserveLessonOrderWhenMiddleLessonSkipped() {
        // Bản ghi đăng ký lớp học phần của sinh viên mẫu dùng để tính điểm chuyên cần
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
        // Danh sách tổng hợp điểm chuyên cần của toàn bộ sinh viên trong lớp học phần ID "10"
        List<StudentScoreSummary> classScores = attendanceScoreService.getScoresForClassGroup("10");
        assertEquals(1, classScores.size());
        assertEquals(2, classScores.get(0).getSessionScores().size());
        assertEquals(1, classScores.get(0).getSessionScores().get(0).getSessionNumber());
        assertEquals(3, classScores.get(0).getSessionScores().get(1).getSessionNumber());

        // 2. getScoresForStudentInClass
        // Bảng tổng hợp điểm chuyên cần cá nhân của sinh viên ID "3" trong lớp học phần ID "10"
        StudentScoreSummary studentScore = attendanceScoreService.getScoresForStudentInClass("3", "10");
        assertEquals(1, studentScore.getSessionScores().get(0).getSessionNumber());
        assertEquals(3, studentScore.getSessionScores().get(1).getSessionNumber());

        // 3. getClassStatistics
        // Đối tượng thống kê điểm chuyên cần theo từng phiên học của cả lớp học phần ID "10"
        ClassScoreStatistics stats = attendanceScoreService.getClassStatistics("10");
        assertEquals(2, stats.getSessionStatistics().size());
        assertEquals(1, stats.getSessionStatistics().get(0).getSessionNumber());
        assertEquals(3, stats.getSessionStatistics().get(1).getSessionNumber());
    }
}
