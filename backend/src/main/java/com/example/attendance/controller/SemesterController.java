package com.example.attendance.controller;

import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.SemesterRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.service.SemesterService;
import com.example.attendance.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Controller cung cấp các API tra cứu danh sách học kỳ theo vai trò người dùng và tạo mới học kỳ cho hệ thống.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/semesters")
public class SemesterController {

    // Repository truy vấn và lưu trữ dữ liệu danh mục học kỳ
    private final SemesterRepository semesterRepository;
    // Dịch vụ tra cứu thông tin chi tiết và vai trò của người dùng đang đăng nhập
    private final UserService userService;
    // Repository truy vấn danh sách đăng ký học phần của sinh viên để lọc các học kỳ có tham gia học
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    // Repository truy vấn danh sách lớp học phần của giảng viên để lọc các học kỳ có giảng dạy
    private final CourseRepository courseRepository;
    // Dịch vụ học kỳ tích hợp Redis Cache (tùy chọn để tương thích ngược với unit test)
    private SemesterService semesterService;

    @Autowired(required = false)
    public void setSemesterService(SemesterService semesterService) {
        this.semesterService = semesterService;
    }

    /**
     * Khởi tạo SemesterController với đầy đủ các repository và service cần thiết qua Constructor Injection.
     * Nhận SemesterRepository, UserService, StudentEnrollmentRepository và CourseRepository để phục vụ lọc và quản lý học kỳ.
     * Tác giả: baodang96
     * @author baodang96
     */
    public SemesterController(SemesterRepository semesterRepository,
                              UserService userService,
                              StudentEnrollmentRepository studentEnrollmentRepository,
                              CourseRepository courseRepository) {
        this.semesterRepository = semesterRepository;
        this.userService = userService;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.courseRepository = courseRepository;
    }

    /**
     * API lấy danh sách các học kỳ hiển thị tương ứng với quyền hạn của người dùng và đánh dấu học kỳ hiện tại (isCurrent).
     * Nếu là ADMIN thì tải toàn bộ học kỳ (kể cả tương lai); nếu là STUDENT hoặc LECTURER thì chỉ lấy các học kỳ mà người đó
     * có lớp học phần đăng ký/giảng dạy và mặc định ẩn học kỳ tương lai trừ khi tham số includeFuture = true;
     * sau đó xác định học kỳ đang diễn ra dựa trên ngày hiện tại và đóng gói thành danh sách Map trả về.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllSemesters(
            Authentication authentication,
            @RequestParam(required = false, defaultValue = "false") boolean includeFuture) {
        // Danh sách các thực thể học kỳ được lọc theo vai trò của người dùng hiện tại
        List<Semester> list;
        // Ngày hiện tại của hệ thống dùng để lọc học kỳ tương lai và xác định học kỳ đang hoạt động
        java.time.LocalDate today = java.time.LocalDate.now();

        // Cờ đánh dấu người dùng đang truy cập có phải Quản trị viên (ADMIN) hay không
        boolean isAdmin = false;
        if (authentication != null && authentication.isAuthenticated()) {
            try {
                // Chuỗi định danh người dùng lấy từ phiên xác thực hiện tại
                String userId = authentication.getName();
                // Đối tượng người dùng đầy đủ được truy vấn từ hệ thống để kiểm tra vai trò (Role)
                User user = userService.getUserById(userId);
                if (user != null && user.getRole() == Role.ADMIN) {
                    isAdmin = true;
                    // Quản trị viên: load toàn bộ học kì có trong hệ thống (kể cả tương lai)
                    list = getAllSemestersCached();
                } else if (user != null && user.getRole() == Role.STUDENT) {
                    // Sinh viên: chỉ load học kì mà bản thân có dữ liệu học phần
                    // Danh sách các bản ghi đăng ký lớp học phần của sinh viên hiện tại
                    List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
                    list = enrollments.stream()
                            .map(e -> e.getCourse() != null ? e.getCourse().getSemester() : null)
                            .filter(Objects::nonNull)
                            .distinct()
                            .sorted(java.util.Comparator.comparing(Semester::getId, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                            .collect(Collectors.toList());
                } else if (user != null && user.getRole() == Role.LECTURER) {
                    // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần
                    // Danh sách các lớp học phần do giảng viên hiện tại phụ trách giảng dạy
                    List<Course> courses = courseRepository.findByLecturerId(user.getId());
                    list = courses.stream()
                            .map(Course::getSemester)
                            .filter(Objects::nonNull)
                            .distinct()
                            .sorted(java.util.Comparator.comparing(Semester::getId, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                            .collect(Collectors.toList());
                } else {
                    list = getAllSemestersCached();
                }
            } catch (Exception ex) {
                list = getAllSemestersCached();
            }
        } else {
            list = getAllSemestersCached();
        }

        // Đối với sinh viên và giảng viên: chỉ load các học kỳ trong quá khứ và hiện tại, không load các học kỳ chưa tới thời gian diễn ra
        // Đối với quản trị viên: luôn load được hết tất cả học kỳ
        if (!includeFuture && !isAdmin) {
            list = list.stream()
                    .filter(s -> s.getStartDate() == null || !s.getStartDate().isAfter(today))
                    .collect(Collectors.toList());
        }

        // Find active semester matching today
        // Học kỳ khớp với ngày hiện tại (nằm trong khoảng từ startDate đến endDate)
        Semester activeMatch = list.stream()
                .filter(s -> s.getStartDate() != null && s.getEndDate() != null
                        && !today.isBefore(s.getStartDate()) && !today.isAfter(s.getEndDate()))
                .findFirst().orElse(null);

        // Fallback: if none matches today, pick the last non-expired one or the latest one
        if (activeMatch == null && !list.isEmpty()) {
            activeMatch = list.stream()
                    .filter(s -> s.getEndDate() != null && !today.isAfter(s.getEndDate()))
                    .findFirst()
                    .orElse(list.get(list.size() - 1));
        }

        // ID của học kỳ được chọn làm học kỳ hiện tại để đánh dấu cờ isCurrent trong dữ liệu trả về
        final Long currentId = activeMatch != null ? activeMatch.getId() : null;

        // Danh sách kết quả học kỳ đã chuyển đổi sang cấu trúc Map chứa đầy đủ thông tin và cờ isCurrent
        List<Map<String, Object>> result = list.stream().map(s -> {
            // Map lưu trữ các thuộc tính chi tiết của từng học kỳ để tuần tự hóa ra JSON
            Map<String, Object> map = new java.util.HashMap<>();
            map.put("id", s.getId());
            map.put("name", s.getName());
            map.put("startDate", s.getStartDate());
            map.put("endDate", s.getEndDate());
            map.put("isCurrent", currentId != null && currentId.equals(s.getId()));
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    /**
     * API dành riêng cho Quản trị viên tạo mới một học kỳ trong hệ thống.
     * Đọc tên học kỳ, ngày bắt đầu và ngày kết thúc từ request body (nếu thiếu ngày bắt đầu sẽ lấy hôm nay,
     * thiếu ngày kết thúc sẽ cộng thêm 4 tháng); nếu tên học kỳ đã tồn tại thì trả về bản ghi cũ,
     * ngược lại khởi tạo thực thể Semester mới và lưu vào cơ sở dữ liệu.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Semester> createSemester(@RequestBody Map<String, String> body) {
        // Tên học kỳ cần tạo mới được lấy từ payload JSON
        String name = body.get("name");
        // Chuỗi ngày bắt đầu học kỳ định dạng ISO nhận từ client
        String startDateStr = body.get("startDate");
        // Chuỗi ngày kết thúc học kỳ định dạng ISO nhận từ client
        String endDateStr = body.get("endDate");

        // Ngày bắt đầu học kỳ sau khi phân tích chuỗi (mặc định là ngày hiện tại nếu bỏ trống)
        java.time.LocalDate startDate = (startDateStr != null && !startDateStr.isBlank())
                ? java.time.LocalDate.parse(startDateStr) : java.time.LocalDate.now();
        // Ngày kết thúc học kỳ sau khi phân tích chuỗi (mặc định kéo dài 4 tháng kể từ ngày bắt đầu nếu bỏ trống)
        java.time.LocalDate endDate = (endDateStr != null && !endDateStr.isBlank())
                ? java.time.LocalDate.parse(endDateStr) : startDate.plusMonths(4);

        if (semesterService != null) {
            return ResponseEntity.ok(semesterService.createSemester(name, startDate, endDate));
        }

        // Bản ghi học kỳ trùng tên đã tồn tại trong cơ sở dữ liệu (nếu có) để tránh tạo trùng lặp
        Semester existing = semesterRepository.findByName(name).orElse(null);
        if (existing != null) {
            return ResponseEntity.ok(existing);
        }

        // Đối tượng thực thể học kỳ mới chuẩn bị lưu xuống cơ sở dữ liệu
        Semester semester = new Semester(name, startDate, endDate);
        return ResponseEntity.ok(semesterRepository.save(semester));
    }

    private List<Semester> getAllSemestersCached() {
        return semesterService != null
                ? semesterService.getAllSemestersOrdered()
                : semesterRepository.findAllByOrderByIdAsc();
    }
}
