package com.example.attendance.integration;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.service.CourseLessonService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.*;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Kiểm thử tích hợp (Integration Test) với cơ sở dữ liệu H2 nhằm xác nhận việc lưu trữ,
 * sắp xếp và cập nhật lịch buổi học không vi phạm ràng buộc duy nhất UNIQUE(course_id, lesson_order).
 *
 * @author baodang96
 */
@DataJpaTest
@ActiveProfiles("test")
class CourseLessonPersistenceTest {

    // Hằng số lưu múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh) dùng để đồng bộ mốc thời gian kiểm thử
    private static final ZoneId VN = CourseLessonService.VN_ZONE;

    // Repository thao tác dữ liệu bảng Khoa (Department) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private DepartmentRepository departmentRepository;
    // Repository thao tác dữ liệu bảng Môn học (Subject) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private SubjectRepository subjectRepository;
    // Repository thao tác dữ liệu bảng Học kỳ (Semester) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private SemesterRepository semesterRepository;
    // Repository thao tác dữ liệu bảng Người dùng (User) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private UserRepository userRepository;
    // Repository thao tác dữ liệu bảng Lớp học phần (Course) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private CourseRepository courseRepository;
    // Repository thao tác dữ liệu bảng Buổi học (CourseLesson) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private CourseLessonRepository lessonRepository;
    // Repository thao tác dữ liệu bảng Khung tiết học (StudyPeriod) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private StudyPeriodRepository studyPeriodRepository;
    // Repository thao tác dữ liệu bảng Phiên điểm danh QR (ClassSession) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private ClassSessionRepository sessionRepository;
    // Repository thao tác dữ liệu bảng Bản ghi điểm danh (AttendanceRecord) trong cơ sở dữ liệu kiểm thử H2
    @Autowired private AttendanceRecordRepository attendanceRecordRepository;
    // Repository thao tác dữ liệu bảng Đăng ký lớp học phần của sinh viên (StudentEnrollment)
    @Autowired private StudentEnrollmentRepository enrollmentRepository;

    // Đối tượng service nghiệp vụ quản lý buổi học cần được kiểm thử tích hợp với DB thật
    private CourseLessonService courseLessonService;
    // Thực thể lớp học phần mẫu đã được lưu vào cơ sở dữ liệu H2 trước mỗi kịch bản kiểm thử
    private Course savedCourse;

    /**
     * Thiết lập dữ liệu nền trước mỗi bài kiểm thử:
     * Khởi tạo đồng hồ cố định lúc 08:00 ngày 01/09/2026 theo giờ Việt Nam, khởi tạo CourseLessonService
     * với các repository thật của H2, đồng thời tạo mới và lưu các thực thể Khoa, Môn học, Học kỳ,
     * Giảng viên và Lớp học phần (3 buổi, 9 tiết) vào cơ sở dữ liệu.
     *
     * @author baodang96
     */
    @BeforeEach
    void setUp() {
        // Đồng hồ cố định tại thời điểm 08:00 ngày 01/09/2026 (múi giờ Việt Nam) để kiểm soát thời gian hiện tại
        Clock fixedClock = Clock.fixed(
                ZonedDateTime.of(LocalDate.of(2026, 9, 1), LocalTime.of(8, 0), VN).toInstant(), VN);
        courseLessonService = new CourseLessonService(
                lessonRepository, studyPeriodRepository, courseRepository,
                sessionRepository, attendanceRecordRepository, enrollmentRepository, fixedClock
        );

        // Thực thể Khoa CNTT đã lưu vào cơ sở dữ liệu để gán cho môn học kiểm thử
        Department dept = departmentRepository.save(new Department("CNTT", "Khoa CNTT"));
        // Thực thể Môn học Lập Trình Web (3 tín chỉ) đã lưu vào cơ sở dữ liệu để tạo lớp học phần
        Subject subject = subjectRepository.save(new Subject("CS201", "Lập Trình Web", dept, 3));
        // Thực thể Học kỳ 1 năm học 2026-2027 đã lưu vào cơ sở dữ liệu để gắn với lớp học phần
        Semester sem = semesterRepository.save(new Semester("HK1-2026-2027", LocalDate.of(2026, 8, 1), LocalDate.of(2026, 12, 31)));
        // Thực thể tài khoản Giảng viên phụ trách lớp học phần đã lưu vào cơ sở dữ liệu
        User lecturer = userRepository.save(new User("TS. A", "lec.test@iuh.edu.vn", "pass", Role.LECTURER, "Nam"));

        // Đối tượng lớp học phần tạm thời với tổng số 3 buổi học và 9 tiết học trước khi lưu vào DB
        Course c = new Course(subject, "DHKTPM17A - Test", "CS201-01", sem, lecturer, 3);
        c.setTotalPeriods(9);
        savedCourse = courseRepository.save(c);
    }

    /**
     * Hàm tiện ích khởi tạo nhanh đối tượng DTO buổi học dùng làm dữ liệu đầu vào cho bài kiểm thử.
     * Nhận vào ngày học, tiết bắt đầu và số lượng tiết học, gán các giá trị tương ứng vào đối tượng
     * CourseLessonDto rồi trả về DTO đã thiết lập.
     *
     * @param date  ngày diễn ra buổi học
     * @param start tiết bắt đầu của buổi học
     * @param num   số tiết kéo dài của buổi học
     * @return đối tượng CourseLessonDto chứa thông tin lịch buổi học
     * @author baodang96
     */
    private static CourseLessonDto dto(LocalDate date, int start, int num) {
        // Đối tượng DTO lưu thông tin ngày học, tiết bắt đầu và số tiết của một buổi học
        CourseLessonDto d = new CourseLessonDto();
        d.setLessonDate(date);
        d.setStartPeriod(start);
        d.setNumPeriods(num);
        return d;
    }

    /**
     * Kiểm thử tích hợp trên cơ sở dữ liệu H2 cho luồng tạo danh sách buổi học không theo thứ tự ngày
     * và đổi lịch chéo vị trí buổi học:
     * Bước 1: Gọi createLessonsForCourse với 3 buổi có ngày lộn xộn (20/09, 10/09, 15/09), flush xuống DB
     * và xác nhận hệ thống tự động sắp xếp tăng dần theo ngày và đánh lại lessonOrder từ 1 đến 3.
     * Bước 2: Đổi lịch Buổi 3 (20/09) lên sớm nhất (05/09, Tiết 7-9) bằng updateLessonSchedule để kiểm chứng
     * cơ chế cập nhật 2 pha (two-phase update) hoạt động trơn tru trên DB thật mà không gây lỗi trùng khóa
     * UNIQUE(course_id, lesson_order), đồng thời xác nhận thứ tự mới của toàn bộ 3 buổi học.
     *
     * @author baodang96
     */
    @Test
    @DisplayName("Integration H2: Tạo buổi học & đổi lịch chéo không vi phạm UNIQUE(course_id, lesson_order)")
    void createAndReorderLessonsWithoutUniqueConstraintViolation() {
        // Danh sách các thực thể buổi học vừa được khởi tạo, sắp xếp lại thứ tự và lưu vào DB
        List<CourseLesson> created = courseLessonService.createLessonsForCourse(savedCourse, List.of(
                dto(LocalDate.of(2026, 9, 20), 1, 3),
                dto(LocalDate.of(2026, 9, 10), 1, 3),
                dto(LocalDate.of(2026, 9, 15), 1, 3)
        ));
        lessonRepository.flush();

        assertEquals(3, created.size());
        assertEquals(LocalDate.of(2026, 9, 10), created.get(0).getLessonDate());
        assertEquals(1, created.get(0).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 15), created.get(1).getLessonDate());
        assertEquals(2, created.get(1).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 20), created.get(2).getLessonDate());
        assertEquals(3, created.get(2).getLessonOrder());

        // Đổi Buổi 3 (20/09) lên sớm nhất (05/09, Tiết 7-9) -> kiểm tra 2-phase update trên DB thật (H2)
        // Mã định danh (ID) của buổi học thứ 3 (ngày 20/09) dùng để truyền vào hàm cập nhật lịch học
        Long lesson3Id = created.get(2).getId();
        // Danh sách DTO các buổi học của lớp sau khi đổi lịch buổi thứ 3 lên ngày 05/09 và đánh lại thứ tự
        List<CourseLessonDto> updated = courseLessonService.updateLessonSchedule(
                savedCourse.getId(), lesson3Id, LocalDate.of(2026, 9, 5), 7);

        assertEquals(3, updated.size());
        assertEquals(1, updated.get(0).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 5), updated.get(0).getLessonDate());
        assertEquals(7, updated.get(0).getStartPeriod());
        assertEquals(9, updated.get(0).getEndPeriod());

        assertEquals(2, updated.get(1).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 10), updated.get(1).getLessonDate());

        assertEquals(3, updated.get(2).getLessonOrder());
        assertEquals(LocalDate.of(2026, 9, 15), updated.get(2).getLessonDate());
    }
}
