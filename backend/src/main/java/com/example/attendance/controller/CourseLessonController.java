package com.example.attendance.controller;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.service.CourseLessonService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Controller cung cấp các API tra cứu tiết học, thời khóa biểu cá nhân, danh sách buổi học của lớp học phần và cập nhật lịch học.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api")
public class CourseLessonController {

    // Dịch vụ xử lý nghiệp vụ thời khóa biểu, trạng thái buổi học hiện tại và dời lịch buổi học
    private final CourseLessonService courseLessonService;
    // Repository truy vấn thông tin lớp học phần để kiểm tra sự tồn tại và giảng viên phụ trách
    private final CourseRepository courseRepository;
    // Repository truy vấn danh sách đăng ký học phần để kiểm tra quyền truy cập của sinh viên
    private final StudentEnrollmentRepository enrollmentRepository;

    /**
     * Khởi tạo CourseLessonController với các service và repository phục vụ quản lý lịch học và kiểm tra phân quyền.
     * Nhận CourseLessonService, CourseRepository và StudentEnrollmentRepository thông qua Constructor Injection.
     * Tác giả: baodang96
     * @author baodang96
     */
    public CourseLessonController(CourseLessonService courseLessonService,
                                  CourseRepository courseRepository,
                                  StudentEnrollmentRepository enrollmentRepository) {
        this.courseLessonService = courseLessonService;
        this.courseRepository = courseRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    /**
     * API lấy danh sách tất cả các khung tiết học chuẩn trong ngày của nhà trường.
     * Gọi trực tiếp CourseLessonService để truy vấn toàn bộ danh sách StudyPeriod và trả về cho phía giao diện.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/study-periods")
    public ResponseEntity<List<StudyPeriod>> getStudyPeriods() {
        return ResponseEntity.ok(courseLessonService.getAllStudyPeriods());
    }

    /**
     * API lấy lịch học hoặc lịch giảng dạy của người dùng đang đăng nhập theo khoảng ngày và mã lớp học phần tùy chọn.
     * Kiểm tra thông tin xác thực Authentication, chuyển đổi tên định danh thành userId dạng Long và lấy quyền (role) đầu tiên,
     * sau đó gọi CourseLessonService để lọc và trả về danh sách các buổi học CourseLessonDto phù hợp.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/schedule")
    public ResponseEntity<List<CourseLessonDto>> getMySchedule(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(required = false) Long courseId,
            Authentication authentication) {
        if (authentication == null) {
            throw new AccessDeniedException("Vui lòng đăng nhập để xem lịch học.");
        }
        // ID của người dùng đang đăng nhập được trích xuất từ thông tin xác thực
        Long userId;
        try {
            userId = Long.parseLong(authentication.getName().trim());
        } catch (NumberFormatException e) {
            throw new AccessDeniedException("Không xác định được tài khoản truy cập.");
        }
        // Chuỗi tên vai trò (quyền hạn) của người dùng hiện tại để phân nhánh truy vấn lịch học
        String role = authentication.getAuthorities().stream()
                .map(a -> a.getAuthority())
                .findFirst()
                .orElse("");
        return ResponseEntity.ok(courseLessonService.getScheduleForUser(userId, role, from, to, courseId));
    }

    /**
     * API lấy toàn bộ danh sách các buổi học theo kế hoạch của một lớp học phần cụ thể.
     * Kiểm tra quyền truy cập của người dùng (cho phép Admin, Giảng viên phụ trách và Sinh viên đã đăng ký lớp),
     * sau đó trả về danh sách CourseLessonDto của lớp học phần đó.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping({"/courses/{courseId}/lessons", "/class-groups/{courseId}/lessons"})
    public ResponseEntity<List<CourseLessonDto>> getCourseLessons(
            @PathVariable Long courseId,
            Authentication authentication) {
        verifyCourseAccess(courseId, authentication, true);
        return ResponseEntity.ok(courseLessonService.getLessonsForCourse(courseId));
    }

    /**
     * API kiểm tra trạng thái buổi học đang diễn ra ở thời điểm hiện tại của một lớp học phần.
     * Chỉ cho phép Quản trị viên hoặc Giảng viên phụ trách lớp truy cập (không mở cho sinh viên),
     * xác thực quyền qua verifyCourseAccess rồi trả về Map chứa thông tin trạng thái buổi học hiện tại.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping({"/courses/{courseId}/current-lesson", "/class-groups/{courseId}/current-lesson"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> getCurrentLessonStatus(
            @PathVariable Long courseId,
            Authentication authentication) {
        verifyCourseAccess(courseId, authentication, false);
        return ResponseEntity.ok(courseLessonService.getCurrentLessonStatus(courseId));
    }

    /**
     * API dành cho Quản trị viên thay đổi ngày học và tiết bắt đầu của một buổi học cụ thể trong lớp học phần.
     * Đọc các trường lessonDate và startPeriod từ request body dạng Map, kiểm tra rỗng, ép kiểu sang LocalDate và int,
     * sau đó gọi CourseLessonService cập nhật lịch buổi học và trả về danh sách buổi học mới nhất của lớp.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping({"/admin/courses/{courseId}/lessons/{lessonId}", "/admin/class-groups/{courseId}/lessons/{lessonId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourseLessonDto>> updateLessonSchedule(
            @PathVariable Long courseId,
            @PathVariable Long lessonId,
            @RequestBody Map<String, Object> body) {
        // Giá trị thô của ngày học mới được lấy từ dữ liệu JSON gửi lên
        Object dateObj = body.get("lessonDate");
        // Giá trị thô của tiết học bắt đầu mới được lấy từ dữ liệu JSON gửi lên
        Object startPeriodObj = body.get("startPeriod");

        if (dateObj == null || dateObj.toString().isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn ngày học mới!");
        }
        if (startPeriodObj == null || startPeriodObj.toString().isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn tiết bắt đầu mới!");
        }

        // Ngày học mới đã được chuẩn hóa sang kiểu LocalDate
        LocalDate newDate = LocalDate.parse(dateObj.toString().trim());
        // Số thứ tự tiết bắt đầu mới đã được chuyển sang kiểu số nguyên
        int newStartPeriod = Integer.parseInt(startPeriodObj.toString().trim());

        // Danh sách các buổi học của lớp học phần sau khi cập nhật lại lịch học thành công
        List<CourseLessonDto> updated = courseLessonService.updateLessonSchedule(courseId, lessonId, newDate, newStartPeriod);
        return ResponseEntity.ok(updated);
    }

    /**
     * API dành cho Quản trị viên xóa lẻ một buổi học chưa diễn ra và chưa có phiên điểm danh của lớp học phần.
     */
    @DeleteMapping({"/admin/courses/{courseId}/lessons/{lessonId}", "/admin/class-groups/{courseId}/lessons/{lessonId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourseLessonDto>> deleteLesson(
            @PathVariable Long courseId,
            @PathVariable Long lessonId) {
        List<CourseLessonDto> remaining = courseLessonService.deleteLesson(courseId, lessonId);
        return ResponseEntity.ok(remaining);
    }

    /**
     * Phương thức nội bộ kiểm tra quyền truy cập của người dùng hiện tại đối với một lớp học phần cụ thể.
     * Cho phép đi tiếp ngay nếu người dùng có quyền ROLE_ADMIN; ngược lại tìm lớp học phần trong DB,
     * kiểm tra nếu là ROLE_LECTURER thì phải đúng giảng viên phụ trách lớp, hoặc nếu bật cờ allowEnrolledStudent
     * thì kiểm tra sinh viên có nằm trong danh sách đăng ký lớp hay không; ném AccessDeniedException nếu vi phạm.
     * Tác giả: baodang96
     * @author baodang96
     */
    private void verifyCourseAccess(Long courseId, Authentication authentication, boolean allowEnrolledStudent) {
        if (authentication == null) return;
        // Cờ xác định người dùng hiện tại có phải là Quản trị viên (ROLE_ADMIN) hay không
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) return;

        // Thực thể lớp học phần được truy vấn từ cơ sở dữ liệu để đối chiếu quyền truy cập
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        // ID người dùng dạng số nguyên dài được chuyển đổi từ tên xác thực hiện tại
        Long userId;
        try {
            userId = Long.parseLong(authentication.getName().trim());
        } catch (NumberFormatException e) {
            throw new AccessDeniedException("Không xác định được tài khoản truy cập.");
        }

        // Cờ xác định người dùng hiện tại có mang vai trò Giảng viên (ROLE_LECTURER) hay không
        boolean isLecturer = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_LECTURER"));
        if (isLecturer) {
            if (course.getLecturer() == null || !course.getLecturer().getId().equals(userId)) {
                throw new AccessDeniedException("Bạn không phải giảng viên phụ trách lớp học phần này!");
            }
            return;
        }

        if (allowEnrolledStudent) {
            if (!enrollmentRepository.existsByCourseIdAndStudentId(courseId, userId)) {
                throw new AccessDeniedException("Bạn không thuộc danh sách sinh viên của lớp học phần này!");
            }
            return;
        }

        throw new AccessDeniedException("Bạn không có quyền truy cập chức năng này!");
    }
}
