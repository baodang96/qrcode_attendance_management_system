package com.example.attendance.service;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.CourseLesson;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.entity.Subject;
import com.example.attendance.entity.User;
import com.example.attendance.entity.VerificationStatus;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseLessonRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.StudyPeriodRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.*;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

/**
 * Bộ kiểm thử đơn vị (Unit Test) cho CourseLessonService dùng Mockito, bao phủ khung 16 tiết học chuẩn,
 * tạo mới danh sách buổi học, chỉnh sửa lịch học, kiểm tra điều kiện gia hạn đi trễ và tổng hợp thời khóa biểu.
 *
 * @author baodang96
 */
@ExtendWith(MockitoExtension.class)
class CourseLessonServiceTest {

    // Hằng số lưu múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh) phục vụ tính toán thời gian kiểm thử
    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    // Đối tượng giả lập (Mock) cho repository truy vấn và lưu trữ buổi học
    @Mock private CourseLessonRepository lessonRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn danh mục khung tiết học chuẩn
    @Mock private StudyPeriodRepository studyPeriodRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn thông tin lớp học phần
    @Mock private CourseRepository courseRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn phiên điểm danh QR của buổi học
    @Mock private ClassSessionRepository sessionRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn bản ghi điểm danh của sinh viên
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    // Đối tượng giả lập (Mock) cho repository truy vấn danh sách đăng ký lớp học phần của sinh viên
    @Mock private StudentEnrollmentRepository enrollmentRepository;

    // Đối tượng CourseLessonService cần được kiểm thử với các phụ thuộc đã được mock
    private CourseLessonService service;

    /**
     * Khởi tạo môi trường trước mỗi bài kiểm thử:
     * Tạo đồng hồ cố định mặc định tại thời điểm 08:00 ngày 10/09/2026 theo múi giờ Việt Nam
     * và tiêm vào đối tượng CourseLessonService cùng các mock repository.
     *
     * @author baodang96
     */
    @BeforeEach
    void setUp() {
        // Default fixed clock: 2026-09-10 08:00 VN
        // Đồng hồ cố định tại mốc 08:00 ngày 10/09/2026 giờ Việt Nam để đảm bảo tính tất định cho kiểm thử thời gian
        Clock fixedClock = Clock.fixed(vnInstant(2026, 9, 10, 8, 0), VN);
        service = new CourseLessonService(
                lessonRepository,
                studyPeriodRepository,
                courseRepository,
                sessionRepository,
                attendanceRecordRepository,
                enrollmentRepository,
                fixedClock
        );
    }

    /**
     * Hàm tiện ích chuyển đổi ngày giờ cụ thể theo múi giờ Việt Nam sang đối tượng Instant (UTC).
     * Nhận vào năm, tháng, ngày, giờ, phút rồi tạo ZonedDateTime theo múi giờ VN và chuyển sang Instant.
     *
     * @param y  năm cần tạo mốc thời gian
     * @param m  tháng cần tạo mốc thời gian
     * @param d  ngày cần tạo mốc thời gian
     * @param hh giờ trong ngày (0-23)
     * @param mm phút trong giờ (0-59)
     * @return đối tượng Instant tương ứng với thời điểm truyền vào tại múi giờ Việt Nam
     * @author baodang96
     */
    private static Instant vnInstant(int y, int m, int d, int hh, int mm) {
        return ZonedDateTime.of(LocalDate.of(y, m, d), LocalTime.of(hh, mm), VN).toInstant();
    }

    /**
     * Hàm tiện ích khởi tạo đối tượng Course mẫu phục vụ các kịch bản kiểm thử.
     * Nhận vào ID lớp, tổng số buổi học và tổng số tiết học, thiết lập tên lớp mặc định cùng trạng thái
     * đang hoạt động (status = true, isActive = true) và trả về thực thể Course.
     *
     * @param id            mã định danh của lớp học phần
     * @param totalSessions tổng số buổi học theo kế hoạch của lớp
     * @param totalPeriods  tổng số tiết học theo kế hoạch của lớp
     * @return đối tượng Course đã được thiết lập đầy đủ thông số cơ bản
     * @author baodang96
     */
    private static Course makeCourse(Long id, int totalSessions, int totalPeriods) {
        // Đối tượng lớp học phần mẫu dùng để kiểm thử các quy tắc nghiệp vụ của buổi học
        Course c = new Course();
        c.setId(id);
        c.setName("DHKTPM17A - Nhóm 1");
        c.setTotalSessions(totalSessions);
        c.setTotalPeriods(totalPeriods);
        c.setStatus(true);
        c.setIsActive(true);
        return c;
    }

    /**
     * Hàm tiện ích khởi tạo đối tượng CourseLessonDto mẫu dùng làm dữ liệu đầu vào khi tạo lịch học.
     * Nhận vào ngày học, tiết bắt đầu và số tiết kéo dài, gán vào DTO mới và trả về kết quả.
     *
     * @param date        ngày diễn ra buổi học
     * @param startPeriod tiết bắt đầu của buổi học
     * @param numPeriods  số lượng tiết của buổi học
     * @return đối tượng CourseLessonDto chứa thông tin buổi học đầu vào
     * @author baodang96
     */
    private static CourseLessonDto makeLessonDto(LocalDate date, int startPeriod, int numPeriods) {
        // Đối tượng DTO chứa dữ liệu lịch của một buổi học đầu vào
        CourseLessonDto dto = new CourseLessonDto();
        dto.setLessonDate(date);
        dto.setStartPeriod(startPeriod);
        dto.setNumPeriods(numPeriods);
        return dto;
    }

    /**
     * Nhóm kiểm thử xác minh cấu hình khung 16 tiết học chuẩn theo đặc tả thời gian học của trường.
     *
     * @author baodang96
     */
    @Nested
    @DisplayName("1. Khung 16 tiết học chuẩn (test/thoi-gian-hoc.md)")
    class StudyPeriodsTests {

        /**
         * Kiểm tra phương thức getAllStudyPeriods khi DB chưa có dữ liệu (trả về danh sách mặc định):
         * Xác nhận hệ thống trả về đúng 16 tiết học (Sáng tiết 1-6, Chiều tiết 7-12, Tối tiết 13-16)
         * và từng tiết khớp chính xác số thứ tự tiết, mã ca học, giờ bắt đầu và giờ kết thúc.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Tất cả 16 tiết học khớp hoàn toàn về giờ bắt đầu, giờ kết thúc và ca học")
        void all16PeriodsMatchSpecification() {
            when(studyPeriodRepository.findAllByOrderByPeriodNumberAsc()).thenReturn(Collections.emptyList());

            // Danh sách 16 khung tiết học thu được từ hàm getAllStudyPeriods của service
            List<StudyPeriod> periods = service.getAllStudyPeriods();
            assertEquals(16, periods.size());

            // Mảng 2 chiều lưu dữ liệu kỳ vọng chuẩn (số tiết, ca học, giờ bắt đầu, giờ kết thúc) của cả 16 tiết
            Object[][] expected = {
                    // Sáng
                    {1, "SANG", LocalTime.of(6, 30), LocalTime.of(7, 20)},
                    {2, "SANG", LocalTime.of(7, 20), LocalTime.of(8, 10)},
                    {3, "SANG", LocalTime.of(8, 10), LocalTime.of(9, 0)},
                    {4, "SANG", LocalTime.of(9, 10), LocalTime.of(10, 0)},
                    {5, "SANG", LocalTime.of(10, 0), LocalTime.of(10, 50)},
                    {6, "SANG", LocalTime.of(10, 50), LocalTime.of(11, 40)},
                    // Chiều
                    {7, "CHIEU", LocalTime.of(12, 30), LocalTime.of(13, 20)},
                    {8, "CHIEU", LocalTime.of(13, 20), LocalTime.of(14, 10)},
                    {9, "CHIEU", LocalTime.of(14, 10), LocalTime.of(15, 0)},
                    {10, "CHIEU", LocalTime.of(15, 10), LocalTime.of(16, 0)},
                    {11, "CHIEU", LocalTime.of(16, 0), LocalTime.of(16, 50)},
                    {12, "CHIEU", LocalTime.of(16, 50), LocalTime.of(17, 40)},
                    // Tối
                    {13, "TOI", LocalTime.of(18, 0), LocalTime.of(18, 50)},
                    {14, "TOI", LocalTime.of(18, 50), LocalTime.of(19, 40)},
                    {15, "TOI", LocalTime.of(19, 50), LocalTime.of(20, 40)},
                    {16, "TOI", LocalTime.of(20, 40), LocalTime.of(21, 30)}
            };

            // Biến đếm chỉ số phần tử i dùng để duyệt đối chiếu từng tiết học thực tế với bảng kỳ vọng
            for (int i = 0; i < expected.length; i++) {
                // Đối tượng tiết học thực tế tại vị trí thứ i trong danh sách trả về
                StudyPeriod sp = periods.get(i);
                assertEquals(expected[i][0], sp.getPeriodNumber(), "Sai số tiết tại index " + i);
                assertEquals(expected[i][1], sp.getShift(), "Sai ca học tại tiết " + (i + 1));
                assertEquals(expected[i][2], sp.getStartTime(), "Sai giờ bắt đầu tại tiết " + (i + 1));
                assertEquals(expected[i][3], sp.getEndTime(), "Sai giờ kết thúc tại tiết " + (i + 1));
            }
        }
    }

    /**
     * Nhóm kiểm thử cho chức năng khởi tạo danh sách buổi học khi tạo lớp mới (createLessonsForCourse),
     * kiểm tra cả luồng hợp lệ, tự động sắp xếp và các ràng buộc chặn dữ liệu sai quy định.
     *
     * @author baodang96
     */
    @Nested
    @DisplayName("2. Tạo lớp mới kèm danh sách buổi học (createLessonsForCourse)")
    class CreateLessonsTests {

        /**
         * Kiểm tra trường hợp tạo hợp lệ 10 buổi học (30 tiết, mỗi buổi 3 tiết) khi dữ liệu đầu vào bị xáo trộn:
         * Đưa vào các buổi học không theo thứ tự ngày và tiết, gọi createLessonsForCourse và xác nhận
         * danh sách lưu ra được sắp xếp tăng dần theo ngày học rồi đến tiết bắt đầu, đánh lessonOrder từ 1 đến 10
         * và tính chính xác endPeriod cho từng buổi.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Hợp lệ: 10 buổi, 30 tiết (3 tiết/buổi), tự động sắp xếp tăng dần theo ngày & tiết")
        void valid10Sessions30PeriodsSortedAutomatically() {
            // Lớp học phần mẫu yêu cầu đúng 10 buổi học và tổng cộng 30 tiết học
            Course course = makeCourse(1L, 10, 30);
            // Danh sách DTO buổi học đầu vào được cố tình sắp xếp lộn xộn thứ tự ngày và ca học
            List<CourseLessonDto> input = new ArrayList<>();
            // Cố tình đưa thứ tự lộn xộn (ngày muộn trước, cùng ngày tiết sau trước)
            input.add(makeLessonDto(LocalDate.of(2026, 9, 25), 7, 3));
            input.add(makeLessonDto(LocalDate.of(2026, 9, 15), 4, 3)); // cùng ngày 15/09 nhưng tiết 4-6
            input.add(makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3)); // cùng ngày 15/09 nhưng tiết 1-3
            // Biến đếm vòng lặp i dùng để sinh thêm 7 buổi học tiếp theo trong tháng 10/2026 cho đủ 10 buổi
            for (int i = 0; i < 7; i++) {
                input.add(makeLessonDto(LocalDate.of(2026, 10, 1 + i * 3), 1, 3));
            }

            when(lessonRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

            // Danh sách thực thể buổi học trả về sau khi được kiểm tra hợp lệ, sắp xếp và lưu trữ
            List<CourseLesson> saved = service.createLessonsForCourse(course, input);
            assertEquals(10, saved.size());

            // Kiểm tra thứ tự sau sắp xếp
            assertEquals(1, saved.get(0).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 15), saved.get(0).getLessonDate());
            assertEquals(1, saved.get(0).getStartPeriod());
            assertEquals(3, saved.get(0).getEndPeriod());

            assertEquals(2, saved.get(1).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 15), saved.get(1).getLessonDate());
            assertEquals(4, saved.get(1).getStartPeriod());
            assertEquals(6, saved.get(1).getEndPeriod());

            assertEquals(3, saved.get(2).getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 25), saved.get(2).getLessonDate());
            assertEquals(7, saved.get(2).getStartPeriod());
            assertEquals(9, saved.get(2).getEndPeriod());

            assertEquals(10, saved.get(9).getLessonOrder());
            assertEquals(LocalDate.of(2026, 10, 19), saved.get(9).getLessonDate());
        }

        /**
         * Kiểm tra quy tắc từ chối khi số lượng buổi học truyền vào (2 buổi) không khớp với
         * cấu hình totalSessions của lớp học phần (10 buổi), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn khi sai số lượng buổi học so với totalSessions của lớp")
        void rejectWrongSessionCount() {
            // Lớp học phần cấu hình tổng cộng 10 buổi học và 30 tiết học
            Course course = makeCourse(1L, 10, 30);
            // Danh sách lịch đầu vào chỉ có 2 buổi (thiếu 8 buổi so với cấu hình của lớp)
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                    makeLessonDto(LocalDate.of(2026, 9, 16), 1, 3)
            );

            // Ngoại lệ bắt được khi gọi hàm tạo lịch với số lượng buổi học không khớp cấu hình lớp
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("không khớp với Tổng số buổi học"));
        }

        /**
         * Kiểm tra quy tắc từ chối khi tổng số tiết của tất cả các buổi cộng lại (5 tiết) không bằng
         * thuộc tính totalPeriods của lớp học phần (6 tiết), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn khi sai tổng số tiết học so với totalPeriods của lớp")
        void rejectWrongTotalPeriods() {
            // Lớp học phần cấu hình 2 buổi học với tổng số 6 tiết học
            Course course = makeCourse(1L, 2, 6);
            // Danh sách 2 buổi học nhưng tổng số tiết chỉ là 3 + 2 = 5 tiết (sai lệch so với 6 tiết)
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                    makeLessonDto(LocalDate.of(2026, 9, 16), 1, 2) // tổng = 5 != 6
            );

            // Ngoại lệ bắt được khi tổng số tiết trong lịch không khớp với tổng số tiết của lớp học phần
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("Tổng số tiết học trong lịch"));
        }

        /**
         * Kiểm tra quy tắc từ chối khi tiết kết thúc của buổi học vượt quá giới hạn tối đa Tiết 16 trong ngày
         * (ví dụ bắt đầu từ Tiết 15 kéo dài 3 tiết dẫn tới tiết kết thúc là 17), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn khi tiết kết thúc vượt quá Tiết 16")
        void rejectEndPeriodExceeding16() {
            // Lớp học phần mẫu có 1 buổi và 3 tiết học
            Course course = makeCourse(1L, 1, 3);
            // Danh sách lịch có buổi bắt đầu từ tiết 15 kéo dài 3 tiết làm tiết kết thúc thành 17 (vượt tiết 16)
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 15, 3) // 15 + 3 - 1 = 17 > 16
            );

            // Ngoại lệ bắt được khi tiết kết thúc vượt quá khung 16 tiết trong ngày
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }

        /**
         * Kiểm tra quy tắc từ chối khi hai buổi học trong cùng một ngày bị giao thoa khung tiết học
         * (Tiết 1-3 và Tiết 3-5 trùng nhau tại Tiết 3), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn khi trùng khung giờ trong cùng một ngày (kể cả chạm biên tiết 3)")
        void rejectOverlappingLessonsSameDay() {
            // Lớp học phần mẫu gồm 2 buổi học và tổng cộng 6 tiết học
            Course course = makeCourse(1L, 2, 6);
            // Danh sách 2 buổi học cùng ngày 15/09 bị chồng lấn nhau tại tiết số 3
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 3), // Tiết 1-3
                    makeLessonDto(LocalDate.of(2026, 9, 15), 3, 3)  // Tiết 3-5 (trùng tiết 3)
            );

            // Ngoại lệ bắt được khi phát hiện hai buổi học trùng khung tiết trong cùng một ngày
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("bị trùng khung giờ"));
        }

        /**
         * Kiểm tra quy tắc từ chối khi danh sách buổi học đầu vào là null hoặc rỗng,
         * đảm bảo hàm createLessonsForCourse ném ngoại lệ IllegalArgumentException cho cả hai trường hợp.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn khi danh sách buổi học rỗng hoặc null")
        void rejectEmptyOrNullLessons() {
            // Lớp học phần mẫu dùng để kiểm thử trường hợp danh sách buổi học rỗng hoặc null
            Course course = makeCourse(1L, 10, 30);
            assertThrows(IllegalArgumentException.class, () -> service.createLessonsForCourse(course, null));
            assertThrows(IllegalArgumentException.class, () -> service.createLessonsForCourse(course, List.of()));
        }

        // ==================== M3: RÀNG BUỘC 1 BUỔI HỌC CHỈ TỒN TẠI TRONG 1 CA ====================

        /**
         * Kiểm tra ràng buộc ca học (M3) khi tạo lớp mới: cho phép đặt tối đa số tiết trọn vẹn trong từng ca đơn lẻ
         * gồm Ca Sáng 6 tiết (Tiết 1-6), Ca Chiều 6 tiết (Tiết 7-12) và Ca Tối 4 tiết (Tiết 13-16).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (createLessonsForCourse): Ca Sáng Tiết 1+6, Ca Chiều Tiết 7+6, Ca Tối Tiết 13+4 đều hợp lệ")
        void allowMaxPeriodsWithinSingleShiftOnCreate() {
            // Lớp học phần mẫu gồm 3 buổi với tổng cộng 16 tiết (6 tiết sáng + 6 tiết chiều + 4 tiết tối)
            Course course = makeCourse(1L, 3, 16); // 6 + 6 + 4 = 16 tiết
            // Danh sách 3 buổi học sử dụng tối đa số tiết cho phép trong mỗi ca học riêng biệt
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 1, 6),  // Sáng: Tiết 1-6
                    makeLessonDto(LocalDate.of(2026, 9, 16), 7, 6),  // Chiều: Tiết 7-12
                    makeLessonDto(LocalDate.of(2026, 9, 17), 13, 4)  // Tối: Tiết 13-16
            );

            when(lessonRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

            // Danh sách các buổi học đã được lưu thành công khi thỏa mãn giới hạn trong một ca học
            List<CourseLesson> saved = service.createLessonsForCourse(course, input);
            assertEquals(3, saved.size());
            assertEquals(1, saved.get(0).getStartPeriod());
            assertEquals(6, saved.get(0).getEndPeriod());
            assertEquals(7, saved.get(1).getStartPeriod());
            assertEquals(12, saved.get(1).getEndPeriod());
            assertEquals(13, saved.get(2).getStartPeriod());
            assertEquals(16, saved.get(2).getEndPeriod());
        }

        /**
         * Kiểm tra ràng buộc ca học (M3) khi tạo lớp mới: chặn trường hợp buổi học bắt đầu ở Ca Sáng (Tiết 5)
         * nhưng kéo dài 3 tiết vắt sang Ca Chiều (kết thúc ở Tiết 7), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Sáng vắt sang Ca Chiều (Tiết 5 + 3 tiết -> Tiết 7)")
        void rejectMorningCrossingIntoAfternoonOnCreate() {
            // Lớp học phần mẫu có 1 buổi và 3 tiết học
            Course course = makeCourse(1L, 1, 3);
            // Danh sách đầu vào gồm 1 buổi từ tiết 5 đến tiết 7 bị vắt từ ca Sáng sang ca Chiều
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 5, 3) // Tiết 5-7 (vắt Sáng -> Chiều)
            );

            // Ngoại lệ bắt được khi buổi học vi phạm quy tắc vắt qua hai ca Sáng và Chiều
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vắt qua nhiều ca học"));
        }

        /**
         * Kiểm tra ràng buộc ca học (M3) khi tạo lớp mới: chặn trường hợp buổi học bắt đầu ở Ca Chiều (Tiết 11)
         * nhưng kéo dài 3 tiết vắt sang Ca Tối (kết thúc ở Tiết 13), ném ngoại lệ IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Chiều vắt sang Ca Tối (Tiết 11 + 3 tiết -> Tiết 13)")
        void rejectAfternoonCrossingIntoEveningOnCreate() {
            // Lớp học phần mẫu có 1 buổi và 3 tiết học
            Course course = makeCourse(1L, 1, 3);
            // Danh sách đầu vào gồm 1 buổi từ tiết 11 đến tiết 13 bị vắt từ ca Chiều sang ca Tối
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 11, 3) // Tiết 11-13 (vắt Chiều -> Tối)
            );

            // Ngoại lệ bắt được khi buổi học vi phạm quy tắc vắt qua hai ca Chiều và Tối
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vắt qua nhiều ca học"));
        }

        /**
         * Kiểm tra ràng buộc ca học (M3) khi tạo lớp mới: chặn trường hợp buổi học ở Ca Tối bắt đầu từ Tiết 13
         * nhưng kéo dài 5 tiết (vượt quá 4 tiết tối đa của Ca Tối và vượt quá Tiết 16), ném IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (createLessonsForCourse): Chặn Ca Tối vượt quá 4 tiết (Tiết 13 + 5 tiết -> Tiết 17)")
        void rejectEveningExceeding4PeriodsOnCreate() {
            // Lớp học phần mẫu có 1 buổi kéo dài 5 tiết học
            Course course = makeCourse(1L, 1, 5);
            // Danh sách đầu vào đặt buổi 5 tiết bắt đầu tại tiết 13 khiến tiết kết thúc vượt quá tiết 16
            List<CourseLessonDto> input = List.of(
                    makeLessonDto(LocalDate.of(2026, 9, 15), 13, 5) // Tiết 13-17 > 16
            );

            // Ngoại lệ bắt được khi ca tối vượt quá tiết 16 tối đa trong ngày
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }

        @Test
        @DisplayName("Chặn tạo lịch học mới nếu giảng viên đã có lớp khác dạy trùng giờ trong DB")
        void rejectCreateLessonsWhenLecturerHasConflictInDb() {
            User lecturer = new User();
            lecturer.setId(50L);
            lecturer.setName("Trần Thị Mai");

            Course course = makeCourse(1L, 1, 3);
            course.setName("DHKTPM17B");
            course.setLecturer(lecturer);

            Course existingCourse = makeCourse(2L, 1, 3);
            existingCourse.setName("DHKTPM17A");
            existingCourse.setLecturer(lecturer);

            LocalDate date = LocalDate.of(2026, 12, 10);
            CourseLesson existingLesson = new CourseLesson(existingCourse, 1, date, 3, 1); // Tiết 1-3

            when(lessonRepository.findActiveByLecturerIdInAndLessonDateIn(List.of(50L), Set.of(date)))
                    .thenReturn(List.of(existingLesson));

            List<CourseLessonDto> input = List.of(makeLessonDto(date, 2, 3)); // Tiết 2-4
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.createLessonsForCourse(course, input));
            assertTrue(ex.getMessage().contains("trùng lịch dạy"));
        }
    }

    /**
     * Nhóm kiểm thử cho chức năng quản trị viên chỉnh sửa lịch buổi học (updateLessonSchedule),
     * bao gồm tính lại tiết kết thúc, đánh lại thứ tự 2 pha và kiểm tra các điều kiện khóa/chặn.
     *
     * @author baodang96
     */
    @Nested
    @DisplayName("3. Admin chỉnh sửa buổi học (updateLessonSchedule)")
    class UpdateLessonScheduleTests {

        /**
         * Kiểm tra chỉnh sửa hợp lệ một buổi học chưa diễn ra (đưa Buổi 3 ngày 26/09 lên sớm nhất ngày 11/09 Tiết 7):
         * Xác nhận tiết kết thúc được tính lại thành Tiết 9, thứ tự các buổi được đánh lại chính xác
         * (l3 thành Buổi 1, l1 thành Buổi 2, l2 thành Buổi 3) và saveAll cùng flush được gọi đúng 2 lần (2 pha).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chỉnh sửa buổi chưa diễn ra: tính lại tiết kết thúc và tự động sắp xếp lại lessonOrder")
        void editUpcomingLessonRecalculatesEndPeriodAndReorders() {
            // Clock = 2026-09-10 08:00 VN
            // Lớp học phần mẫu có 3 buổi và tổng cộng 9 tiết học
            Course course = makeCourse(1L, 3, 9);
            // Thực thể Buổi 1 ban đầu diễn ra vào ngày 12/09/2026 (Tiết 1-3)
            CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 12), 3, 1); l1.setId(101L);
            // Thực thể Buổi 2 ban đầu diễn ra vào ngày 19/09/2026 (Tiết 1-3)
            CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 19), 3, 1); l2.setId(102L);
            // Thực thể Buổi 3 ban đầu diễn ra vào ngày 26/09/2026 (Tiết 1-3), sẽ được dời lịch lên sớm nhất
            CourseLesson l3 = new CourseLesson(course, 3, LocalDate.of(2026, 9, 26), 3, 1); l3.setId(103L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(103L)).thenReturn(Optional.of(l3));
            when(sessionRepository.existsByLessonId(103L)).thenReturn(false);
            // Danh sách toàn bộ các buổi học hiện có của lớp dùng để sắp xếp và đánh lại thứ tự
            List<CourseLesson> all = new ArrayList<>(List.of(l1, l2, l3));
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(all);
            when(sessionRepository.findByCourseId(1L)).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(1L)).thenReturn(30L);

            // Đưa Buổi 3 (26/09) lên sớm nhất: 11/09 Tiết 7 (7..9)
            // Danh sách DTO các buổi học trả về sau khi cập nhật lịch và sắp xếp lại thứ tự
            List<CourseLessonDto> result = service.updateLessonSchedule(1L, 103L, LocalDate.of(2026, 9, 11), 7);

            // l3 trở thành Buổi 1, l1 -> Buổi 2, l2 -> Buổi 3
            assertEquals(1, l3.getLessonOrder());
            assertEquals(LocalDate.of(2026, 9, 11), l3.getLessonDate());
            assertEquals(7, l3.getStartPeriod());
            assertEquals(9, l3.getEndPeriod());

            assertEquals(2, l1.getLessonOrder());
            assertEquals(3, l2.getLessonOrder());

            // Kiểm tra saveAll & flush được gọi 2 pha để tránh unique constraint violation
            verify(lessonRepository, times(2)).saveAll(anyList());
            verify(lessonRepository, times(2)).flush();
            assertEquals(3, result.size());
        }

        /**
         * Kiểm tra quy tắc H4: chặn không cho phép chỉnh sửa lịch buổi học nếu lớp học phần đã kết thúc
         * (isActive == false), dù buổi học đó có ngày ở tương lai, ném ngoại lệ IllegalStateException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("H4: Chặn chỉnh sửa buổi học trên lớp đã kết thúc (isActive == false)")
        void blockEditOnInactiveEndedCourse() {
            // Lớp học phần đã kết thúc hoạt động (isActive được đặt thành false)
            Course endedCourse = makeCourse(1L, 1, 3);
            endedCourse.setIsActive(false);
            // Buổi học thuộc lớp đã kết thúc, dù ngày học 20/09 vẫn ở tương lai so với mốc clock hiện tại
            CourseLesson futureLesson = new CourseLesson(endedCourse, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(endedCourse));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));

            // Ngoại lệ trạng thái bắt được khi cố tình sửa lịch trên lớp học phần đã kết thúc
            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 25), 1));
            assertTrue(ex.getMessage().contains("Lớp học phần đã kết thúc"));
            verify(lessonRepository, never()).save(any());
        }

        /**
         * Kiểm tra quy tắc khóa chỉnh sửa đối với buổi học đã bắt đầu hoặc đã qua thời gian bắt đầu
         * (clock hiện tại 08:00 lớn hơn hoặc bằng giờ bắt đầu Tiết 1 là 06:30 cùng ngày), kể cả khi chưa tạo QR.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Khóa không cho chỉnh sửa buổi học đã diễn ra (kể cả chưa tạo mã QR)")
        void lockEditForPastOrStartedLessonWithoutQr() {
            // Clock = 2026-09-10 08:00 VN
            // Buổi học ngày 2026-09-10 Tiết 1-3 (06:30 - 09:00) -> đang diễn ra (now >= 06:30)
            // Lớp học phần mẫu đang hoạt động dùng cho kịch bản kiểm thử khóa buổi học đã bắt đầu
            Course course = makeCourse(1L, 1, 3);
            // Buổi học bắt đầu lúc 06:30 ngày 10/09/2026 (đã bắt đầu tại thời điểm clock 08:00)
            CourseLesson startedLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);
            startedLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(startedLesson));

            // Ngoại lệ trạng thái bắt được khi chỉnh sửa buổi học đã diễn ra
            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 20), 1));
            assertTrue(ex.getMessage().contains("đã diễn ra nên bị khóa"));
        }

        /**
         * Kiểm tra quy tắc khóa chỉnh sửa khi buổi học đã tồn tại phiên điểm danh QR trong cơ sở dữ liệu
         * (sessionRepository.existsByLessonId trả về true), ném ngoại lệ IllegalStateException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Khóa không cho chỉnh sửa buổi học đã có phiên QR")
        void lockEditForLessonWithExistingQrSession() {
            // Lớp học phần mẫu đang hoạt động
            Course course = makeCourse(1L, 1, 3);
            // Buổi học có lịch trong tương lai nhưng đã phát sinh phiên điểm danh QR gắn kèm
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(true);

            // Ngoại lệ trạng thái bắt được do buổi học đã có phiên điểm danh QR nên bị khóa sửa đổi
            IllegalStateException ex = assertThrows(IllegalStateException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 25), 1));
            assertTrue(ex.getMessage().contains("đã diễn ra nên bị khóa"));
        }

        /**
         * Kiểm tra quy tắc chặn dời lịch buổi học về thời điểm trong quá khứ hoặc tiết học đã trôi qua trong ngày hôm nay
         * (ví dụ dời về ngày hôm qua 09/09 hoặc Tiết 1 lúc 06:30 của ngày 10/09 khi hiện tại đã là 08:00).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn sửa ngày mới về quá khứ hoặc thời điểm hiện tại")
        void blockEditingToPastTime() {
            // Clock = 2026-09-10 08:00 VN
            // Lớp học phần mẫu đang hoạt động
            Course course = makeCourse(1L, 1, 3);
            // Buổi học chưa diễn ra (ngày 20/09/2026) dùng để thử cập nhật sang mốc thời gian quá khứ
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(false);

            // Chuyển về ngày 2026-09-09 (quá khứ)
            // Ngoại lệ bắt được khi dời lịch buổi học sang ngày hôm trước (09/09/2026)
            IllegalArgumentException ex1 = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 9), 1));
            assertTrue(ex1.getMessage().contains("tương lai"));

            // Chuyển về hôm nay 2026-09-10 Tiết 1 (06:30 < 08:00)
            // Ngoại lệ bắt được khi dời lịch về tiết học đã bắt đầu trước thời điểm hiện tại trong cùng ngày
            IllegalArgumentException ex2 = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 10), 1));
            assertTrue(ex2.getMessage().contains("tương lai"));
        }

        /**
         * Kiểm tra quy tắc chặn chỉnh sửa tiết bắt đầu khiến tiết kết thúc mới vượt quá Tiết 16
         * (buổi 3 tiết đổi sang bắt đầu ở Tiết 15 làm tiết kết thúc thành 17), ném IllegalArgumentException.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn sửa tiết bắt đầu khiến tiết kết thúc vượt Tiết 16")
        void blockEditingExceedingPeriod16() {
            // Lớp học phần mẫu có 1 buổi kéo dài 3 tiết
            Course course = makeCourse(1L, 1, 3);
            // Buổi học tương lai kéo dài 3 tiết dùng để kiểm thử cập nhật tiết bắt đầu vượt khung
            CourseLesson futureLesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            futureLesson.setId(101L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(101L)).thenReturn(Optional.of(futureLesson));
            when(sessionRepository.existsByLessonId(101L)).thenReturn(false);

            // Ngoại lệ bắt được khi đổi tiết bắt đầu sang 15 làm tiết kết thúc vượt quá tiết 16
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 101L, LocalDate.of(2026, 9, 20), 15)); // 15+3-1=17
            assertTrue(ex.getMessage().contains("vượt quá Tiết 16"));
        }

        /**
         * Kiểm tra quy tắc chặn dời lịch buổi học sang trùng khung tiết với một buổi học khác của cùng lớp
         * trong cùng một ngày (đổi Buổi 2 sang ngày 15/09 Tiết 2-4 trùng với Buổi 1 Tiết 1-3).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Chặn sửa trùng khung giờ với buổi khác trong cùng ngày")
        void blockEditingOverlappingAnotherLesson() {
            // Lớp học phần mẫu gồm 2 buổi học, mỗi buổi 3 tiết
            Course course = makeCourse(1L, 2, 6);
            // Buổi học thứ nhất cố định tại ngày 15/09/2026 từ Tiết 1 đến Tiết 3
            CourseLesson l1 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 15), 3, 1); l1.setId(101L); // Tiết 1-3
            // Buổi học thứ hai ban đầu ở ngày 20/09/2026, sẽ thử dời sang trùng ngày và giờ với Buổi 1
            CourseLesson l2 = new CourseLesson(course, 2, LocalDate.of(2026, 9, 20), 3, 1); l2.setId(102L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(102L)).thenReturn(Optional.of(l2));
            when(sessionRepository.existsByLessonId(102L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(List.of(l1, l2));

            // Đổi l2 sang 15/09 Tiết 2-4 -> trùng với l1 (Tiết 1-3)
            // Ngoại lệ bắt được khi khung giờ mới của Buổi 2 chồng lấn với khung giờ của Buổi 1
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 102L, LocalDate.of(2026, 9, 15), 2));
            assertTrue(ex.getMessage().contains("bị trùng với Buổi 1"));
        }

        // ==================== M3 (updateLessonSchedule): RÀNG BUỘC 1 CA ====================

        /**
         * Kiểm tra ràng buộc ca học (M3) khi cập nhật lịch buổi học: cho phép đổi sang trọn Ca Sáng (Tiết 1-6),
         * trọn Ca Chiều (Tiết 7-12) đối với buổi 6 tiết, và trọn Ca Tối (Tiết 13-16) đối với buổi 4 tiết.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (updateLessonSchedule): Hợp lệ khi đổi sang Ca Sáng (1+6), Ca Chiều (7+6), Ca Tối (13+4)")
        void allowSingleShiftMaxPeriodsOnUpdate() {
            // Lớp học phần mẫu phục vụ kiểm thử đổi ca học hợp lệ
            Course course = makeCourse(1L, 1, 6);
            // Buổi học kéo dài 6 tiết dùng để kiểm thử chuyển đổi giữa trọn Ca Sáng và trọn Ca Chiều
            CourseLesson lesson6 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 6, 1);
            lesson6.setId(201L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(201L)).thenReturn(Optional.of(lesson6));
            when(sessionRepository.existsByLessonId(201L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(lesson6)));
            when(sessionRepository.findByCourseId(1L)).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(1L)).thenReturn(10L);

            // Đổi sang Ca Sáng Tiết 1..6
            service.updateLessonSchedule(1L, 201L, LocalDate.of(2026, 9, 21), 1);
            assertEquals(1, lesson6.getStartPeriod());
            assertEquals(6, lesson6.getEndPeriod());

            // Đổi sang Ca Chiều Tiết 7..12
            service.updateLessonSchedule(1L, 201L, LocalDate.of(2026, 9, 22), 7);
            assertEquals(7, lesson6.getStartPeriod());
            assertEquals(12, lesson6.getEndPeriod());

            // Buổi 4 tiết đổi sang Ca Tối Tiết 13..16
            // Buổi học kéo dài 4 tiết dùng để kiểm thử chuyển sang trọn Ca Tối (Tiết 13-16)
            CourseLesson lesson4 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 23), 4, 1);
            lesson4.setId(202L);
            when(lessonRepository.findById(202L)).thenReturn(Optional.of(lesson4));
            when(sessionRepository.existsByLessonId(202L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(lesson4)));

            service.updateLessonSchedule(1L, 202L, LocalDate.of(2026, 9, 24), 13);
            assertEquals(13, lesson4.getStartPeriod());
            assertEquals(16, lesson4.getEndPeriod());
        }

        /**
         * Kiểm tra ràng buộc ca học (M3) khi cập nhật lịch buổi học: chặn mọi thao tác đổi tiết bắt đầu làm buổi học
         * vắt từ Ca Sáng sang Ca Chiều (Tiết 5-7), từ Ca Chiều sang Ca Tối (Tiết 11-13), hoặc tràn Ca Tối quá Tiết 16 (Tiết 13-17).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("M3 (updateLessonSchedule): Chặn đổi lịch vắt ca Sáng->Chiều (5+3), Chiều->Tối (11+3), Tối vượt 4 tiết (13+5)")
        void rejectCrossShiftAndEveningOverflowOnUpdate() {
            // Lớp học phần mẫu dùng để kiểm thử chặn đổi lịch vắt qua nhiều ca học
            Course course = makeCourse(1L, 1, 3);
            // Buổi học kéo dài 3 tiết dùng để thử dời sang vị trí giao thoa giữa hai ca học
            CourseLesson lesson3 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 3, 1);
            lesson3.setId(301L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(course));
            when(lessonRepository.findById(301L)).thenReturn(Optional.of(lesson3));
            when(sessionRepository.existsByLessonId(301L)).thenReturn(false);

            // Sáng -> Chiều: Tiết 5 + 3 tiết (5..7)
            // Ngoại lệ bắt được khi đổi lịch làm buổi 3 tiết vắt từ ca Sáng sang ca Chiều
            IllegalArgumentException exMorning = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 301L, LocalDate.of(2026, 9, 21), 5));
            assertTrue(exMorning.getMessage().contains("vắt qua nhiều ca học"));

            // Chiều -> Tối: Tiết 11 + 3 tiết (11..13)
            // Ngoại lệ bắt được khi đổi lịch làm buổi 3 tiết vắt từ ca Chiều sang ca Tối
            IllegalArgumentException exAfternoon = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 301L, LocalDate.of(2026, 9, 21), 11));
            assertTrue(exAfternoon.getMessage().contains("vắt qua nhiều ca học"));

            // Tối vượt 4 tiết: buổi 5 tiết đặt ở Tiết 13 (13..17)
            // Buổi học kéo dài 5 tiết dùng để kiểm thử trường hợp đặt vào ca Tối vượt quá tiết 16
            CourseLesson lesson5 = new CourseLesson(course, 1, LocalDate.of(2026, 9, 20), 5, 1);
            lesson5.setId(302L);
            when(lessonRepository.findById(302L)).thenReturn(Optional.of(lesson5));
            when(sessionRepository.existsByLessonId(302L)).thenReturn(false);

            // Ngoại lệ bắt được khi đổi buổi 5 tiết sang bắt đầu tại tiết 13 vượt quá giới hạn tiết 16
            IllegalArgumentException exEvening = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 302L, LocalDate.of(2026, 9, 21), 13));
            assertTrue(exEvening.getMessage().contains("vượt quá Tiết 16"));
        }

        @Test
        @DisplayName("Chặn sửa buổi học khi giảng viên bị trùng tiết với lớp học phần khác trong cùng ngày (Tiết 4-6 và Tiết 1-3 vs 2-4)")
        void blockEditingWhenLecturerHasOverlappingCourseOnSameDay() {
            User lecturer = new User();
            lecturer.setId(50L);
            lecturer.setName("Trần Thị Mai");

            Subject sub1 = new Subject();
            sub1.setName("Kiến Trúc Phần Mềm");
            Course targetCourse = makeCourse(1L, 1, 3);
            targetCourse.setName("DHKTPM17B");
            targetCourse.setSubject(sub1);
            targetCourse.setLecturer(lecturer);

            Subject sub2 = new Subject();
            sub2.setName("Cơ Sở Dữ Liệu Nâng Cao");
            Course otherCourse = makeCourse(2L, 1, 3);
            otherCourse.setName("DHKTPM17A");
            otherCourse.setSubject(sub2);
            otherCourse.setLecturer(lecturer);

            CourseLesson targetLesson = new CourseLesson(targetCourse, 1, LocalDate.of(2026, 12, 15), 3, 1);
            targetLesson.setId(501L);

            LocalDate conflictDate = LocalDate.of(2026, 12, 10);
            CourseLesson otherSamePeriods = new CourseLesson(otherCourse, 1, conflictDate, 3, 4); // Tiết 4-6
            otherSamePeriods.setId(601L);
            CourseLesson otherPartialPeriods = new CourseLesson(otherCourse, 2, conflictDate, 3, 1); // Tiết 1-3
            otherPartialPeriods.setId(602L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(targetCourse));
            when(lessonRepository.findById(501L)).thenReturn(Optional.of(targetLesson));
            when(sessionRepository.existsByLessonId(501L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(targetLesson)));
            when(lessonRepository.findActiveByLecturerIdAndLessonDate(50L, conflictDate))
                    .thenReturn(List.of(otherSamePeriods, otherPartialPeriods));

            // Trường hợp 1: trùng y hệt Tiết 4-6 ngày 10/12/2026
            IllegalArgumentException exExact = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 501L, conflictDate, 4));
            assertTrue(exExact.getMessage().contains("trùng lịch dạy"));
            assertTrue(exExact.getMessage().contains("Trần Thị Mai"));

            // Trường hợp 2: giao một phần Tiết 2-4 với Tiết 1-3
            IllegalArgumentException exPartial = assertThrows(IllegalArgumentException.class,
                    () -> service.updateLessonSchedule(1L, 501L, conflictDate, 2));
            assertTrue(exPartial.getMessage().contains("trùng lịch dạy"));
        }

        @Test
        @DisplayName("Cho phép sửa buổi học cùng ngày nếu giảng viên dạy khác khung giờ không giao nhau (Tiết 1-3 vs Tiết 4-6)")
        void allowEditingWhenLecturerHasNonOverlappingCourseOnSameDay() {
            User lecturer = new User();
            lecturer.setId(50L);
            lecturer.setName("Trần Thị Mai");

            Course targetCourse = makeCourse(1L, 1, 3);
            targetCourse.setName("DHKTPM17B");
            targetCourse.setLecturer(lecturer);

            Course otherCourse = makeCourse(2L, 1, 3);
            otherCourse.setName("DHKTPM17A");
            otherCourse.setLecturer(lecturer);

            CourseLesson targetLesson = new CourseLesson(targetCourse, 1, LocalDate.of(2026, 12, 15), 3, 1);
            targetLesson.setId(501L);

            LocalDate targetDate = LocalDate.of(2026, 12, 10);
            CourseLesson otherLesson = new CourseLesson(otherCourse, 1, targetDate, 3, 1); // Tiết 1-3
            otherLesson.setId(601L);

            when(courseRepository.findById(1L)).thenReturn(Optional.of(targetCourse));
            when(lessonRepository.findById(501L)).thenReturn(Optional.of(targetLesson));
            when(sessionRepository.existsByLessonId(501L)).thenReturn(false);
            when(lessonRepository.findByCourseIdOrderByLessonOrderAsc(1L)).thenReturn(new ArrayList<>(List.of(targetLesson)));
            when(lessonRepository.findActiveByLecturerIdAndLessonDate(50L, targetDate))
                    .thenReturn(List.of(otherLesson));
            when(sessionRepository.findByCourseId(1L)).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(1L)).thenReturn(0L);

            // Chuyển sang Tiết 4-6 cùng ngày -> hợp lệ
            List<CourseLessonDto> updated = service.updateLessonSchedule(1L, 501L, targetDate, 4);
            assertEquals(1, updated.size());
            assertEquals(4, targetLesson.getStartPeriod());
            assertEquals(6, targetLesson.getEndPeriod());
        }
    }

    /**
     * Nhóm kiểm thử cho phương thức kiểm tra điều kiện mở lại (gia hạn đi trễ) phiên điểm danh
     * và chuyển đổi thực thể buổi học sang DTO (toDto).
     *
     * @author baodang96
     */
    @Nested
    @DisplayName("4. Kiểm tra điều kiện gia hạn đi trễ & trạng thái DTO")
    class ReopenConditionAndDtoTests {

        /**
         * Kiểm tra hàm canSessionReopenWithinLesson với đầy đủ 4 điều kiện ràng buộc:
         * 1. Cho phép khi phiên đang EXPIRED, chưa từng gia hạn, chưa quá 1 giờ kể từ startedAt và chưa hết giờ buổi học.
         * 2. Từ chối khi thời điểm hiện tại chạm hoặc vượt mốc 1 giờ kể từ startedAt.
         * 3. Cho phép ở đúng biên giờ kết thúc buổi học (09:00) nhưng từ chối ngay khi vượt quá giờ kết thúc (09:01).
         * 4. Từ chối khi phiên đã từng được gia hạn trước đó (reopenedAt khác null).
         *
         * @author baodang96
         */
        @Test
        @DisplayName("canSessionReopenWithinLesson kiểm tra đúng đủ 4 điều kiện")
        void canSessionReopenWithinLessonChecksAllConstraints() {
            // Lớp học phần mẫu dùng cho buổi học kiểm thử điều kiện gia hạn
            Course course = makeCourse(1L, 1, 3);
            // Tiết 1-3: 06:30 - 09:00
            // Buổi học diễn ra ngày 10/09/2026 từ Tiết 1 đến Tiết 3 (khung giờ 06:30 - 09:00)
            CourseLesson lesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1);

            // Phiên điểm danh QR ở trạng thái EXPIRED dùng để kiểm tra các mốc thời gian xin gia hạn
            ClassSession s = new ClassSession();
            s.setLesson(lesson);
            s.setStatus(SessionStatus.EXPIRED);
            s.setStartedAt(vnInstant(2026, 9, 10, 7, 0));

            // 1. Hợp lệ: 07:45 (< 08:00 và <= 09:00)
            assertTrue(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 7, 45)));

            // 2. Quá 1 giờ kể từ startedAt: 08:00 (đúng mốc +1h -> không trước 1h) & 08:01
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 0)));
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 1)));

            // 3. Quá giờ kết thúc buổi học dù chưa đủ 1 giờ từ startedAt
            s.setStartedAt(vnInstant(2026, 9, 10, 8, 30));
            assertTrue(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 9, 0))); // biên cuối buổi
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 9, 1))); // quá giờ buổi

            // 4. Đã từng gia hạn 1 lần
            s.setReopenedAt(vnInstant(2026, 9, 10, 8, 45));
            assertFalse(service.canSessionReopenWithinLesson(s, vnInstant(2026, 9, 10, 8, 50)));
        }

        /**
         * Kiểm tra hàm toDto khi chưa có phiên QR gắn kèm ở các mốc thời gian khác nhau so với khung giờ buổi học (06:30 - 09:00):
         * Trước giờ học (06:29) trả về trạng thái UPCOMING và editable = true; trong giờ học (07:00) trả về IN_PROGRESS
         * và editable = false; sau giờ học mà không tạo QR (09:01) trả về MISSED và editable = false.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("toDto trả về đúng trạng thái UPCOMING/IN_PROGRESS/MISSED/COMPLETED và cờ editable")
        void toDtoStatusAndEditableFlag() {
            // Lớp học phần mẫu đang hoạt động để kiểm tra cờ editable trên DTO
            Course course = makeCourse(1L, 1, 3);
            // Buổi học ngày 10/09/2026 khung giờ 06:30 - 09:00 (Tiết 1-3)
            CourseLesson lesson = new CourseLesson(course, 1, LocalDate.of(2026, 9, 10), 3, 1); // 06:30 - 09:00
            lesson.setId(10L);

            // DTO buổi học được ánh xạ tại thời điểm 06:29 (trước khi buổi học bắt đầu)
            CourseLessonDto upcoming = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 6, 29));
            assertEquals("UPCOMING", upcoming.getStatus());
            assertTrue(upcoming.isEditable());

            // DTO buổi học được ánh xạ tại thời điểm 07:00 (đang trong thời gian diễn ra buổi học)
            CourseLessonDto inProgress = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 7, 0));
            assertEquals("IN_PROGRESS", inProgress.getStatus());
            assertFalse(inProgress.isEditable());

            // DTO buổi học được ánh xạ tại thời điểm 09:01 (đã kết thúc khung giờ mà không có phiên QR)
            CourseLessonDto missed = service.toDto(lesson, null, 20, vnInstant(2026, 9, 10, 9, 1));
            assertEquals("MISSED", missed.getStatus());
            assertFalse(missed.isEditable());
        }
    }

    /**
     * Nhóm kiểm thử cho chức năng lấy thời khóa biểu / lịch giảng dạy tổng hợp theo vai trò người dùng (getScheduleForUser).
     *
     * @author baodang96
     */
    @Nested
    @DisplayName("5. Lấy lịch học / giảng dạy tổng hợp (/api/schedule)")
    class ScheduleForUserTests {

        /**
         * Kiểm tra luồng lấy lịch giảng dạy cho vai trò Giảng viên (ROLE_LECTURER):
         * Xác nhận mỗi phần tử DTO trả về chứa đầy đủ thông tin môn học, tên lớp, tên giảng viên, học kỳ,
         * sĩ số đăng ký, đồng thời bật cờ canCreateQr = true cho buổi đang diễn ra và false cho buổi tương lai.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Giảng viên nhận đủ thông tin môn học, cờ canCreateQr đúng giờ và session đã tạo")
        void lecturerScheduleIncludesAllCoursesAndCanCreateQr() {
            // Thực thể môn học Lập Trình Web gắn với lớp học phần của giảng viên
            Subject subj = new Subject();
            subj.setCode("CS201");
            subj.setName("Lập Trình Web");

            // Thực thể giảng viên phụ trách lớp học phần cần truy vấn lịch dạy
            User lecturer = new User();
            lecturer.setId(1L);
            lecturer.setName("TS. Nguyễn Văn A");

            // Thực thể học kỳ diễn ra lớp học phần
            Semester sem = new Semester();
            sem.setName("HK1-2026-2027");

            // Lớp học phần của giảng viên gồm 15 buổi và 45 tiết học
            Course c = makeCourse(10L, 15, 45);
            c.setCode("CS201-01");
            c.setSubject(subj);
            c.setLecturer(lecturer);
            c.setSemester(sem);

            // Clock mặc định setUp là 2026-09-10 08:00 VN -> Buổi 1 (06:30-09:00) đang diễn ra
            // Buổi học thứ nhất đang diễn ra tại thời điểm hiện tại (08:00 nằm trong 06:30 - 09:00)
            CourseLesson activeLesson = new CourseLesson(c, 1, LocalDate.of(2026, 9, 10), 3, 1);
            activeLesson.setId(101L);

            // Buổi học thứ hai diễn ra vào tuần kế tiếp (chưa tới giờ tạo mã QR)
            CourseLesson upcomingLesson = new CourseLesson(c, 2, LocalDate.of(2026, 9, 17), 3, 1);
            upcomingLesson.setId(102L);

            when(courseRepository.findByLecturerId(1L)).thenReturn(List.of(c));
            when(lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(List.of(10L)))
                    .thenReturn(List.of(activeLesson, upcomingLesson));
            when(sessionRepository.findByCourseIdIn(List.of(10L))).thenReturn(Collections.emptyList());
            when(enrollmentRepository.countByCourseId(10L)).thenReturn(45L);

            // Danh sách lịch giảng dạy trả về cho giảng viên có ID = 1L
            List<CourseLessonDto> result = service.getScheduleForUser(1L, "ROLE_LECTURER", null, null, null);
            assertEquals(2, result.size());

            // DTO của buổi học thứ nhất (đang diễn ra, cho phép tạo QR)
            CourseLessonDto first = result.get(0);
            assertEquals("Lập Trình Web", first.getSubjectName());
            assertEquals("DHKTPM17A - Nhóm 1", first.getCourseName());
            assertEquals("TS. Nguyễn Văn A", first.getLecturerName());
            assertEquals("HK1-2026-2027", first.getSemesterName());
            assertEquals(45L, first.getEnrolledCount());
            assertEquals(Boolean.TRUE, first.getCanCreateQr());

            // DTO của buổi học thứ hai (chưa tới thời gian diễn ra nên không được tạo QR)
            CourseLessonDto second = result.get(1);
            assertEquals(Boolean.FALSE, second.getCanCreateQr());
        }

        /**
         * Kiểm tra luồng lấy thời khóa biểu cho vai trò Sinh viên (ROLE_STUDENT):
         * Xác nhận trạng thái điểm danh cá nhân (myAttendanceStatus) được điền đúng theo từng trường hợp:
         * VERIFIED khi có bản ghi điểm danh hợp lệ kèm thời gian quét, ABSENT khi phiên đã đóng mà không có bản ghi,
         * và NONE khi buổi học chưa phát sinh phiên điểm danh QR.
         *
         * @author baodang96
         */
        @Test
        @DisplayName("Sinh viên nhận trạng thái điểm danh cá nhân VERIFIED, ABSENT và NONE chính xác theo từng buổi")
        void studentSchedulePopulatesAttendanceStatuses() {
            // Lớp học phần mà sinh viên đã đăng ký theo học
            Course c = makeCourse(20L, 15, 45);

            // Buổi học thứ nhất nơi sinh viên đã quét mã điểm danh thành công
            CourseLesson lessonVerified = new CourseLesson(c, 1, LocalDate.of(2026, 9, 3), 3, 1);
            lessonVerified.setId(201L);
            // Phiên điểm danh đã đóng của buổi học thứ nhất
            ClassSession s1 = new ClassSession();
            s1.setId(501L);
            s1.setCourse(c);
            s1.setLesson(lessonVerified);
            s1.setStatus(SessionStatus.CLOSED);

            // Buổi học thứ hai đã đóng phiên điểm danh nhưng sinh viên vắng mặt không quét QR
            CourseLesson lessonAbsent = new CourseLesson(c, 2, LocalDate.of(2026, 9, 8), 3, 1);
            lessonAbsent.setId(202L);
            // Phiên điểm danh đã đóng của buổi học thứ hai
            ClassSession s2 = new ClassSession();
            s2.setId(502L);
            s2.setCourse(c);
            s2.setLesson(lessonAbsent);
            s2.setStatus(SessionStatus.CLOSED);

            // Buổi học thứ ba chưa được giảng viên mở phiên điểm danh QR
            CourseLesson lessonBlank = new CourseLesson(c, 3, LocalDate.of(2026, 9, 10), 3, 1);
            lessonBlank.setId(203L);

            // Bản ghi đăng ký lớp học phần liên kết sinh viên với lớp học phần c
            StudentEnrollment enrollment = new StudentEnrollment();
            enrollment.setCourse(c);

            // Bản ghi điểm danh hợp lệ (VERIFIED) của sinh viên tại phiên s1 (Buổi 1)
            AttendanceRecord rec = new AttendanceRecord();
            rec.setSession(s1);
            rec.setVerificationStatus(VerificationStatus.VERIFIED);
            rec.setScannedAt(vnInstant(2026, 9, 3, 6, 45));

            when(enrollmentRepository.findByStudentId(4L)).thenReturn(List.of(enrollment));
            when(lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(List.of(20L)))
                    .thenReturn(List.of(lessonVerified, lessonAbsent, lessonBlank));
            when(sessionRepository.findByCourseIdIn(List.of(20L))).thenReturn(List.of(s1, s2));
            when(enrollmentRepository.countByCourseId(20L)).thenReturn(30L);
            when(attendanceRecordRepository.findByStudentId(4L)).thenReturn(List.of(rec));

            // Danh sách lịch học kèm trạng thái điểm danh cá nhân trả về cho sinh viên có ID = 4L
            List<CourseLessonDto> result = service.getScheduleForUser(4L, "ROLE_STUDENT", null, null, null);
            assertEquals(3, result.size());
            assertEquals("VERIFIED", result.get(0).getMyAttendanceStatus());
            assertNotNull(result.get(0).getMyScannedAt());
            assertEquals("ABSENT", result.get(1).getMyAttendanceStatus());
            assertEquals("NONE", result.get(2).getMyAttendanceStatus());
        }
    }
}
