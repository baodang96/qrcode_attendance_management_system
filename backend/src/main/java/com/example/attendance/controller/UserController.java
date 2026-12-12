package com.example.attendance.controller;

import com.example.attendance.dto.BulkCreateClassRequest;
import com.example.attendance.dto.ScheduleConflictCheckDtos.LecturerConflictCheckRequest;
import com.example.attendance.dto.ScheduleConflictCheckDtos.StudentScheduleConflictCheckRequest;
import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.service.UserService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Controller cung cấp các API quản lý người dùng, hồ sơ cá nhân, khoa, môn học,
 * lớp danh nghĩa, lớp học phần và danh sách sinh viên/giảng viên trong hệ thống.
 *
 * @author baodang96
 */
@RestController
@RequestMapping("/api")
public class UserController {

    // Dịch vụ xử lý nghiệp vụ liên quan đến người dùng, lớp học phần và sinh viên
    private final UserService userService;
    // Kho lưu trữ truy vấn dữ liệu lớp danh nghĩa (ClassGroup)
    private final ClassGroupRepository classGroupRepository;
    // Kho lưu trữ truy vấn dữ liệu lớp học phần (Course)
    private final CourseRepository courseRepository;
    // Kho lưu trữ truy vấn dữ liệu khoa (Department)
    private final DepartmentRepository departmentRepository;
    // Kho lưu trữ truy vấn dữ liệu môn học (Subject)
    private final SubjectRepository subjectRepository;
    // Kho lưu trữ truy vấn dữ liệu học kỳ (Semester)
    private final SemesterRepository semesterRepository;
    // Kho lưu trữ truy vấn dữ liệu đăng ký học phần của sinh viên (StudentEnrollment)
    private final StudentEnrollmentRepository studentEnrollmentRepository;

    /**
     * Hàm khởi tạo UserController với các dependency được tiêm vào qua Constructor Injection.
     * Nhận vào UserService cùng các Repository quản lý lớp danh nghĩa, lớp học phần, khoa,
     * môn học, học kỳ và đăng ký học phần để phục vụ xử lý các yêu cầu HTTP.
     *
     * @author baodang96
     */
    public UserController(UserService userService,
                          ClassGroupRepository classGroupRepository,
                          CourseRepository courseRepository,
                          DepartmentRepository departmentRepository,
                          SubjectRepository subjectRepository,
                          SemesterRepository semesterRepository,
                          StudentEnrollmentRepository studentEnrollmentRepository) {
        this.userService = userService;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
        this.subjectRepository = subjectRepository;
        this.semesterRepository = semesterRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
    }

    /**
     * API lấy thông tin hồ sơ của người dùng hiện đang đăng nhập.
     * Nhận đối tượng Authentication từ phiên bảo mật, lấy định danh người dùng qua authentication.getName(),
     * truy vấn thông tin User từ UserService và chuyển đổi sang cấu trúc Map trước khi trả về HTTP 200 OK.
     *
     * @author baodang96
     */
    @GetMapping("/users/me")
    public ResponseEntity<Map<String, Object>> getCurrentUser(Authentication authentication) {
        // Đối tượng người dùng hiện tại được truy xuất từ cơ sở dữ liệu theo ID xác thực
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(toUserMap(user));
    }

    /**
     * API cập nhật thông tin hồ sơ cá nhân của người dùng đang đăng nhập.
     * Nhận thông tin xác thực Authentication và dữ liệu cập nhật từ body request, trích xuất họ tên,
     * giới tính, số điện thoại, ngày sinh (hỗ trợ xóa ngày sinh nếu gửi chuỗi rỗng), kiểm tra quyền ADMIN
     * nếu có yêu cầu đổi lớp danh nghĩa, sau đó gọi UserService cập nhật và trả về thông tin người dùng mới.
     *
     * @author baodang96
     */
    @PutMapping("/users/me")
    public ResponseEntity<Map<String, Object>> updateCurrentUser(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        // Định danh (ID) của người dùng đang đăng nhập lấy từ thông tin xác thực
        String userId = authentication.getName();
        // Thực thể người dùng hiện tại dùng để kiểm tra vai trò (role) trước khi cập nhật
        User currentUser = userService.getUserById(userId);

        // Họ và tên mới của người dùng được lấy từ dữ liệu yêu cầu
        String name = getString(body, "name");
        // Giới tính mới của người dùng được lấy từ dữ liệu yêu cầu
        String gender = getString(body, "gender");
        // Số điện thoại mới của người dùng được lấy từ dữ liệu yêu cầu
        String phone = getString(body, "phone");
        // Chuỗi ngày sinh thô được trích xuất từ dữ liệu yêu cầu
        String dobStr = getString(body, "dob");
        // Giá trị ngày sinh kiểu LocalDate sau khi phân tích cú pháp từ chuỗi dobStr (hoặc null nếu rỗng)
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        // Cờ đánh dấu có xóa thông tin ngày sinh hiện tại hay không khi client gửi khóa "dob" rỗng
        boolean clearDob = body.containsKey("dob") && (dobStr == null || dobStr.isBlank());

        // Không cho phép sinh viên và giảng viên thay đổi lớp danh nghĩa hoặc khoa, chỉ có quản trị viên được thay đổi
        // Mã lớp danh nghĩa mới (chỉ cho phép gán giá trị nếu người dùng hiện tại có quyền ADMIN)
        String classGroupId = null;
        if (currentUser.getRole() == Role.ADMIN && body.containsKey("classGroupId")) {
            classGroupId = getString(body, "classGroupId");
        }
        String departmentId = null;
        if (currentUser.getRole() == Role.ADMIN && body.containsKey("departmentId")) {
            departmentId = getString(body, "departmentId");
        }

        // Đối tượng người dùng sau khi đã được cập nhật hồ sơ thành công trong cơ sở dữ liệu
        User updated = userService.updateUserProfile(userId, name, gender, phone, dob, clearDob, classGroupId, departmentId);
        return ResponseEntity.ok(toUserMap(updated));
    }

    /**
     * API đổi mật khẩu cho người dùng đang đăng nhập.
     * Nhận mật khẩu hiện tại (oldPassword) và mật khẩu mới (newPassword) từ body request,
     * xác thực và cập nhật mật khẩu đã mã hóa qua UserService.
     */
    @PutMapping("/users/profile/password")
    public ResponseEntity<Map<String, String>> changePassword(
            Authentication authentication,
            @RequestBody Map<String, Object> body) {
        String userId = authentication.getName();
        String oldPassword = getString(body, "oldPassword");
        String newPassword = getString(body, "newPassword");
        userService.changePassword(userId, oldPassword, newPassword);
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công!"));
    }

    /**
     * API lấy danh sách toàn bộ người dùng trong hệ thống (dành cho ADMIN và LECTURER).
     * Gọi UserService để lấy tất cả bản ghi User, ánh xạ từng thực thể sang Map thông qua hàm toUserMap
     * và trả về danh sách kết quả trong phản hồi HTTP 200 OK.
     *
     * @author baodang96
     */
    @GetMapping("/admin/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        // Danh sách thông tin người dùng đã được chuyển đổi sang dạng Map để trả về cho client
        List<Map<String, Object>> users = userService.getAllUsers().stream()
                .map(this::toUserMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    /**
     * API tạo mới một tài khoản người dùng trong hệ thống (chỉ dành cho ADMIN).
     * Nhận thông tin người dùng từ body request (họ tên, email, mật khẩu, vai trò, giới tính, SĐT,
     * ngày sinh, lớp danh nghĩa, mã sinh viên), phân tích kiểu dữ liệu ngày sinh và enum Role
     * (mặc định là STUDENT nếu không hợp lệ), gọi UserService tạo mới và trả về dữ liệu người dùng vừa tạo.
     *
     * @author baodang96
     */
    @PostMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, Object> body) {
        // Họ và tên của người dùng cần tạo mới
        String name = getString(body, "name");
        // Địa chỉ email đăng nhập của người dùng cần tạo mới
        String email = getString(body, "email");
        // Mật khẩu khởi tạo cho tài khoản người dùng mới
        String password = getString(body, "password");
        // Chuỗi biểu diễn vai trò (role) của người dùng gửi lên từ client
        String roleStr = getString(body, "role");
        // Giới tính của người dùng cần tạo mới
        String gender = getString(body, "gender");
        // Số điện thoại liên hệ của người dùng cần tạo mới
        String phone = getString(body, "phone");
        // Chuỗi ngày sinh của người dùng gửi lên từ client
        String dobStr = getString(body, "dob");
        // Mã định danh lớp danh nghĩa mà sinh viên thuộc về
        String classGroupId = getString(body, "classGroupId");
        // Mã định danh khoa/viện trực thuộc của người dùng
        String departmentId = getString(body, "departmentId");
        // Mã số sinh viên (nếu tài khoản tạo mới là sinh viên)
        String studentCode = getString(body, "studentCode");
        // Đối tượng LocalDate biểu diễn ngày sinh sau khi chuyển đổi từ chuỗi dobStr
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        // Vai trò của người dùng mới, mặc định khởi tạo là sinh viên (STUDENT)
        Role role = Role.STUDENT;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        // Thực thể người dùng mới sau khi được lưu thành công qua UserService
        User created = userService.createUser(name, email, password, role, gender, phone, dob, classGroupId, studentCode, departmentId);
        return ResponseEntity.ok(toUserMap(created));
    }

    /**
     * API cập nhật thông tin chi tiết của một người dùng bất kỳ theo ID (chỉ dành cho ADMIN).
     * Nhận ID người dùng từ đường dẫn URL và các trường cần sửa từ body request, chuyển đổi ngày sinh,
     * trạng thái hoạt động và vai trò (Role), sau đó gọi UserService lưu thay đổi và trả về thông tin đã cập nhật.
     *
     * @author baodang96
     */
    @PutMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateUser(@PathVariable String id, @RequestBody Map<String, Object> body) {
        // Họ và tên cập nhật của người dùng
        String name = getString(body, "name");
        // Địa chỉ email cập nhật của người dùng
        String email = getString(body, "email");
        // Chuỗi vai trò cập nhật được lấy từ dữ liệu yêu cầu
        String roleStr = getString(body, "role");
        // Giới tính cập nhật của người dùng
        String gender = getString(body, "gender");
        // Số điện thoại cập nhật của người dùng
        String phone = getString(body, "phone");
        // Chuỗi ngày sinh cập nhật được lấy từ dữ liệu yêu cầu
        String dobStr = getString(body, "dob");
        // Mã lớp danh nghĩa cập nhật của người dùng
        String classGroupId = getString(body, "classGroupId");
        // Mã khoa/viện trực thuộc cập nhật của người dùng
        String departmentId = getString(body, "departmentId");
        // Mã số sinh viên cập nhật của người dùng
        String studentCode = getString(body, "studentCode");
        // Ngày sinh kiểu LocalDate sau khi phân tích cú pháp từ chuỗi dobStr
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        // Trạng thái kích hoạt/khóa tài khoản của người dùng
        Boolean status = (Boolean) body.get("status");

        // Giá trị enum Role mới của người dùng (giữ null nếu không truyền hoặc sai định dạng)
        Role role = null;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        // Thực thể người dùng sau khi được UserService cập nhật thông tin
        User updated = userService.updateUser(id, name, email, role, gender, phone, dob, status, classGroupId, studentCode, departmentId);
        return ResponseEntity.ok(toUserMap(updated));
    }

    /**
     * API cập nhật lại mật khẩu cho một người dùng bất kỳ theo ID (chỉ dành cho ADMIN).
     */
    @PutMapping("/admin/users/{id}/password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> resetUserPassword(
            @PathVariable String id,
            @RequestBody Map<String, Object> body) {
        String newPassword = getString(body, "newPassword");
        userService.resetUserPassword(id, newPassword);
        return ResponseEntity.ok(Map.of("message", "Cập nhật mật khẩu thành công!"));
    }

    /**
     * API tải tệp Excel (.xlsx) mẫu để nhập hàng loạt người dùng vào bảng users (chỉ dành cho ADMIN).
     */
    @GetMapping("/admin/users/import-template")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> downloadUsersImportTemplate() {
        byte[] excelBytes = userService.generateUsersImportTemplate();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_nhap_danh_sach_nguoi_dung.xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(excelBytes);
    }

    /**
     * API tải tệp Excel (.xlsx) mẫu danh sách lớp học phần (sinh động từ danh mục môn học & giảng viên hiện có).
     */
    @GetMapping("/admin/class-groups/import-template")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> downloadClassListImportTemplate() {
        byte[] excelBytes = userService.generateClassListImportTemplate();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_danh_sach_lop_hoc.xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(excelBytes);
    }

    /**
     * API tải tệp Excel (.xlsx) mẫu lịch học từng buổi (sinh động theo số buổi, số tiết và ngày bắt đầu học kỳ).
     */
    @GetMapping("/admin/schedules/import-template")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> downloadScheduleImportTemplate(
            @RequestParam(required = false, defaultValue = "10") Integer totalSessions,
            @RequestParam(required = false, defaultValue = "30") Integer totalPeriods,
            @RequestParam(required = false) String semesterStartDate) {
        byte[] excelBytes = userService.generateScheduleImportTemplate(totalSessions, totalPeriods, semesterStartDate);
        String filename = "mau_lich_hoc_" + totalSessions + "buoi_" + totalPeriods + "tiet.xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(excelBytes);
    }

    /**
     * API xem trước dữ liệu người dùng đọc từ tệp Excel (.xlsx / .xls) trước khi lưu vào hệ thống (chỉ dành cho ADMIN).
     */
    @PostMapping(value = "/admin/users/import-excel/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> previewUsersFromExcel(@RequestParam("file") MultipartFile file) {
        List<Map<String, String>> rows = userService.previewUsersFromExcel(file);
        return ResponseEntity.ok(Map.of("rows", rows, "totalRows", rows.size()));
    }

    /**
     * API nhập hàng loạt người dùng từ danh sách JSON đã xem trước và chỉnh sửa (chỉ dành cho ADMIN).
     */
    @PostMapping("/admin/users/import-batch")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> importUsersBatch(@RequestBody List<Map<String, Object>> users) {
        return ResponseEntity.ok(userService.importUsersBatch(users));
    }

    /**
     * API nhập hàng loạt người dùng từ tệp Excel (.xlsx / .xls) vào bảng users (chỉ dành cho ADMIN).
     */
    @PostMapping(value = "/admin/users/import-excel", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> importUsersFromExcel(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(userService.importUsersFromExcel(file));
    }

    /**
     * API xóa mềm (vô hiệu hóa) tài khoản người dùng theo ID (chỉ dành cho ADMIN).
     * Nhận ID người dùng qua PathVariable, gọi UserService.softDeleteUser để chuyển trạng thái tài khoản
     * sang ngưng hoạt động và trả về thông tin người dùng sau khi xóa mềm.
     *
     * @author baodang96
     */
    @DeleteMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteUser(@PathVariable String id, Authentication authentication) {
        String currentUserId = authentication != null ? authentication.getName() : null;
        // Thực thể người dùng sau khi đã được đánh dấu xóa mềm trong hệ thống
        User deleted = userService.softDeleteUser(id, currentUserId);
        return ResponseEntity.ok(toUserMap(deleted));
    }

    // ==========================================
    // DEPARTMENTS (KHOA)
    // ==========================================

    /**
     * API lấy danh sách tất cả các khoa trong trường.
     * Truy vấn toàn bộ bản ghi Department từ DepartmentRepository và trả về danh sách trong HTTP 200 OK.
     *
     * @author baodang96
     */
    @GetMapping("/departments")
    public ResponseEntity<List<Department>> getDepartments() {
        return ResponseEntity.ok(departmentRepository.findAll());
    }

    /**
     * API thêm mới một khoa vào hệ thống (chỉ dành cho ADMIN).
     * Nhận mã khoa và tên khoa từ body request, kiểm tra tính hợp lệ không rỗng và kiểm tra trùng mã khoa
     * (không phân biệt hoa thường), sau đó khởi tạo đối tượng Department, lưu vào DB và trả về bản ghi vừa tạo.
     *
     * @author baodang96
     */
    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Department> createDepartment(@RequestBody Map<String, Object> body) {
        // Mã định danh viết tắt của khoa cần tạo mới
        String code = getString(body, "code");
        // Tên đầy đủ của khoa cần tạo mới
        String name = getString(body, "name");
        if (code == null || code.isBlank() || name == null || name.isBlank()) {
            throw new IllegalArgumentException("Mã khoa và tên khoa không được để trống!");
        }
        if (departmentRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã khoa đã tồn tại: " + code);
        }
        // Thực thể khoa mới được chuẩn hóa mã viết hoa và cắt khoảng trắng thừa
        Department dept = new Department(code.trim().toUpperCase(), name.trim());
        return ResponseEntity.ok(departmentRepository.save(dept));
    }

    // ==========================================
    // SUBJECTS (MÔN HỌC)
    // ==========================================

    /**
     * API lấy danh sách các môn học, hỗ trợ lọc theo mã khoa nếu có truyền tham số departmentId.
     * Chuyển đổi tham số departmentId sang kiểu Long; nếu hợp lệ thì lọc môn học theo khoa, ngược lại lấy tất cả môn học,
     * sau đó đóng gói thông tin từng môn kèm thông tin khoa chủ quản vào danh sách Map trả về cho client.
     *
     * @author baodang96
     */
    @GetMapping("/subjects")
    public ResponseEntity<List<Map<String, Object>>> getSubjects(@RequestParam(required = false) String departmentId) {
        // ID của khoa dạng số nguyên dài sau khi chuyển đổi từ tham số truy vấn
        Long deptId = parseLong(departmentId);
        // Danh sách các thực thể môn học truy vấn từ DB (lọc theo khoa hoặc lấy toàn bộ)
        List<Subject> subjects = (deptId != null)
                ? subjectRepository.findByDepartmentId(deptId)
                : subjectRepository.findAll();

        // Danh sách kết quả môn học đã được ánh xạ sang cấu trúc Map chứa đầy đủ thông tin khoa
        List<Map<String, Object>> result = subjects.stream().map(s -> {
            // Map lưu trữ các thuộc tính chi tiết của từng môn học
            Map<String, Object> map = new HashMap<>();
            map.put("id", s.getId());
            map.put("code", s.getCode());
            map.put("name", s.getName());
            map.put("credits", s.getCredits());
            map.put("departmentId", s.getDepartment() != null ? s.getDepartment().getId() : null);
            map.put("departmentName", s.getDepartment() != null ? s.getDepartment().getName() : "");
            map.put("departmentCode", s.getDepartment() != null ? s.getDepartment().getCode() : "");
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    /**
     * API tạo mới một môn học trong hệ thống (chỉ dành cho ADMIN).
     * Nhận mã môn, tên môn, ID khoa và số tín chỉ từ body request; kiểm tra dữ liệu bắt buộc, kiểm tra trùng mã môn
     * và sự tồn tại của khoa trong DB; phân tích số tín chỉ (mặc định là 3), sau đó lưu môn học mới và trả về kết quả.
     *
     * @author baodang96
     */
    @PostMapping("/subjects")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Subject> createSubject(@RequestBody Map<String, Object> body) {
        // Mã môn học được lấy từ dữ liệu yêu cầu
        String code = getString(body, "code");
        // Tên môn học được lấy từ dữ liệu yêu cầu
        String name = getString(body, "name");
        // Chuỗi ID của khoa quản lý môn học được lấy từ dữ liệu yêu cầu
        String departmentId = getString(body, "departmentId");
        // Giá trị thô biểu diễn số tín chỉ của môn học từ body request
        Object creditsObj = body.get("credits");

        if (code == null || code.isBlank() || name == null || name.isBlank() || departmentId == null || departmentId.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập đầy đủ mã môn, tên môn và chọn khoa!");
        }
        if (subjectRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã môn học đã tồn tại: " + code);
        }

        // ID của khoa sau khi chuyển đổi sang kiểu Long để truy vấn cơ sở dữ liệu
        Long deptId = parseLong(departmentId);
        // Thực thể khoa quản lý môn học được tìm thấy trong cơ sở dữ liệu
        Department dept = (deptId != null) ? departmentRepository.findById(deptId).orElse(null) : null;
        if (dept == null) {
            throw new IllegalArgumentException("Khoa không tồn tại: " + departmentId);
        }

        // Số tín chỉ của môn học, mặc định là 3 nếu không truyền hoặc lỗi định dạng số
        int credits = 3;
        if (creditsObj != null) {
            try {
                credits = Integer.parseInt(creditsObj.toString());
            } catch (Exception ignored) {}
        }

        // Thực thể môn học mới được khởi tạo với mã in hoa, tên đã cắt khoảng trắng, khoa và số tín chỉ
        Subject subject = new Subject(code.trim().toUpperCase(), name.trim(), dept, credits);
        return ResponseEntity.ok(subjectRepository.save(subject));
    }

    // ==========================================
    // NOMINAL CLASSES (LỚP DANH NGHĨA)
    // ==========================================

    /**
     * API lấy danh sách tất cả các lớp danh nghĩa (lớp sinh hoạt / lớp hành chính).
     * Truy vấn toàn bộ ClassGroup từ cơ sở dữ liệu, ánh xạ từng lớp sang Map gồm ID, tên lớp và thông tin khoa,
     * rồi trả về danh sách cho client.
     *
     * @author baodang96
     */
    @GetMapping({"/nominal-classes", "/admin/nominal-classes"})
    public ResponseEntity<List<Map<String, Object>>> getNominalClasses() {
        // Danh sách toàn bộ thực thể lớp danh nghĩa lấy từ cơ sở dữ liệu
        List<ClassGroup> groups = classGroupRepository.findAll();
        // Danh sách thông tin các lớp danh nghĩa sau khi chuyển đổi sang dạng Map
        List<Map<String, Object>> result = groups.stream().map(g -> {
            // Map chứa thông tin chi tiết của một lớp danh nghĩa và khoa trực thuộc
            Map<String, Object> map = new HashMap<>();
            map.put("id", g.getId());
            map.put("name", g.getName());
            map.put("departmentId", g.getDepartment() != null ? g.getDepartment().getId() : null);
            map.put("departmentName", g.getDepartment() != null ? g.getDepartment().getName() : "");
            return map;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    /**
     * API tạo mới một lớp danh nghĩa (chỉ dành cho ADMIN).
     * Nhận tên lớp và mã khoa từ body request, kiểm tra tên lớp không được để trống và chưa tồn tại trong DB,
     * tìm kiếm thực thể khoa tương ứng (nếu có), sau đó tạo và lưu bản ghi ClassGroup mới.
     *
     * @author baodang96
     */
    @PostMapping({"/nominal-classes", "/admin/nominal-classes"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ClassGroup> createNominalClass(@RequestBody Map<String, Object> body) {
        // Tên lớp danh nghĩa cần tạo mới
        String name = getString(body, "name");
        // Chuỗi ID khoa trực thuộc của lớp danh nghĩa (không bắt buộc)
        String departmentId = getString(body, "departmentId");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Tên lớp danh nghĩa không được để trống!");
        }
        if (classGroupRepository.existsByName(name.trim())) {
            throw new IllegalArgumentException("Lớp danh nghĩa đã tồn tại: " + name);
        }

        // ID khoa dạng Long sau khi chuyển đổi từ chuỗi departmentId
        Long deptId = parseLong(departmentId);
        // Thực thể khoa tương ứng tìm từ DB (hoặc null nếu không truyền/không tìm thấy)
        Department dept = (deptId != null)
                ? departmentRepository.findById(deptId).orElse(null)
                : null;

        // Đối tượng lớp danh nghĩa mới chuẩn bị lưu vào cơ sở dữ liệu
        ClassGroup cg = new ClassGroup(name.trim(), dept);
        return ResponseEntity.ok(classGroupRepository.save(cg));
    }

    // ==========================================
    // COURSES & CLASS GROUPS (HỌC PHẦN / LỚP HỌC PHẦN)
    // ==========================================

    /**
     * API lấy danh sách các lớp học phần theo vai trò của người dùng hiện đang đăng nhập.
     * - Nếu là STUDENT: truy vấn danh sách đăng ký học phần của sinh viên, bỏ qua các học kỳ chưa bắt đầu
     *   (trừ khi includeFuture = true) và đính kèm trạng thái cấm thi (examBanned).
     * - Nếu là ADMIN: lấy toàn bộ lớp học phần trong hệ thống.
     * - Nếu là LECTURER: lấy các lớp học phần do giảng viên đó phụ trách và lọc bỏ học kỳ tương lai nếu includeFuture = false.
     * Cuối cùng ánh xạ danh sách lớp học phần sang dạng Map và trả về kết quả.
     *
     * @author baodang96
     */
    @GetMapping({"/class-groups", "/courses"})
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getClassGroups(
            Authentication authentication,
            @RequestParam(required = false, defaultValue = "false") boolean includeFuture) {
        // Định danh người dùng đang đăng nhập lấy từ phiên xác thực
        String userId = authentication.getName();
        // Thông tin thực thể người dùng hiện tại để phân nhánh xử lý theo vai trò
        User user = userService.getUserById(userId);
        // Ngày hiện tại theo múi giờ Việt Nam dùng để kiểm tra thời gian bắt đầu học kỳ
        java.time.LocalDate today = java.time.LocalDate.now(com.example.attendance.service.CourseLessonService.VN_ZONE);

        if (user.getRole() == Role.STUDENT) {
            // Danh sách các bản ghi đăng ký lớp học phần của sinh viên hiện tại
            List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
            // Danh sách Map chứa thông tin lớp học phần kèm trạng thái cấm thi trả về cho sinh viên
            List<Map<String, Object>> result = new ArrayList<>();
            // Duyệt qua từng bản ghi đăng ký học phần e của sinh viên
            for (StudentEnrollment e : enrollments) {
                // Thực thể lớp học phần gắn với bản ghi đăng ký hiện tại
                Course c = e.getCourse();
                if (!includeFuture && c.getSemester() != null && c.getSemester().getStartDate() != null && c.getSemester().getStartDate().isAfter(today)) {
                    continue; // Không load lớp học phần của học kỳ chưa tới thời gian diễn ra
                }
                // Map thông tin chi tiết của lớp học phần sau khi chuyển đổi kèm cờ cấm thi
                Map<String, Object> map = toCourseMap(c);
                map.put("examBanned", e.getExamBanned());
                result.add(map);
            }
            return ResponseEntity.ok(result);
        }

        // Danh sách các lớp học phần truy vấn được đối với vai trò ADMIN hoặc LECTURER
        List<Course> courses;
        switch (user.getRole()) {
            case ADMIN -> courses = courseRepository.findAll();
            case LECTURER -> courses = courseRepository.findByLecturerId(user.getId());
            default -> courses = List.of();
        }

        if (!includeFuture && user.getRole() != Role.ADMIN) {
            courses = courses.stream()
                    .filter(c -> c.getSemester() == null || c.getSemester().getStartDate() == null || !c.getSemester().getStartDate().isAfter(today))
                    .collect(Collectors.toList());
        }

        // Danh sách thông tin các lớp học phần đã được chuẩn hóa sang cấu trúc Map để trả về
        List<Map<String, Object>> result = courses.stream()
                .map(this::toCourseMap)
                .collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    /**
     * API lấy dữ liệu tổng quan bảng điều khiển (dashboard) dành cho sinh viên đang đăng nhập.
     * Truy vấn toàn bộ danh sách đăng ký học phần của sinh viên từ DB, chuyển đổi từng lớp học phần sang Map
     * kèm trạng thái cấm thi (examBanned), đóng gói vào danh sách classDetails và trả về phản hồi JSON.
     *
     * @author baodang96
     */
    @GetMapping("/student/dashboard")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getStudentDashboard(Authentication authentication) {
        // Định danh người dùng của sinh viên đang đăng nhập
        String userId = authentication.getName();
        // Thực thể người dùng tương ứng với sinh viên hiện tại
        User user = userService.getUserById(userId);
        // Danh sách các bản ghi đăng ký lớp học phần của sinh viên
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
        // Danh sách chi tiết từng lớp học phần để hiển thị trên trang dashboard của sinh viên
        List<Map<String, Object>> classDetails = new ArrayList<>();
        // Duyệt qua từng bản ghi đăng ký học phần e để tổng hợp thông tin lớp học
        for (StudentEnrollment e : enrollments) {
            // Thực thể lớp học phần lấy từ bản ghi đăng ký
            Course c = e.getCourse();
            // Map chứa dữ liệu chuẩn hóa của lớp học phần và trạng thái cấm thi
            Map<String, Object> cMap = toCourseMap(c);
            cMap.put("examBanned", e.getExamBanned());
            // Map bọc thông tin lớp học phần dưới hai khóa tương thích giao diện là classGroup và course
            Map<String, Object> detail = new HashMap<>();
            detail.put("classGroup", cMap);
            detail.put("course", cMap);
            classDetails.add(detail);
        }
        // Map kết quả tổng hợp trả về cho giao diện dashboard sinh viên
        Map<String, Object> res = new HashMap<>();
        res.put("classDetails", classDetails);
        return ResponseEntity.ok(res);
    }

    /**
     * API tạo mới một lớp học phần kèm lịch học chi tiết (chỉ dành cho ADMIN).
     * Nhận thông tin tên lớp học phần, môn học (hỗ trợ khóa phụ courseId), mã lớp, giảng viên, học kỳ,
     * tổng số buổi, tổng số tiết và danh sách buổi học (lessons); tự động áp dụng giá trị mặc định hoặc dự phòng
     * cho môn học/học kỳ/số buổi/số tiết nếu thiếu, chuyển đổi danh sách buổi học sang CourseLessonDto,
     * sau đó gọi UserService khởi tạo lớp học phần và trả về dữ liệu dạng Map.
     *
     * @author baodang96
     */
    @PostMapping({"/admin/class-groups", "/courses"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createClassGroup(@RequestBody Map<String, Object> body) {
        // Tên lớp học phần cần tạo mới (bắt buộc)
        String name = getString(body, "name");
        // Chuỗi ID môn học được chọn từ yêu cầu (ưu tiên khóa subjectId)
        String subjectId = getString(body, "subjectId");
        if (subjectId == null || subjectId.isBlank()) {
            subjectId = getString(body, "courseId"); // legacy fallback
        }
        // Mã lớp học phần (nếu người dùng chỉ định thủ công)
        String code = getString(body, "code");
        // Chuỗi ID giảng viên được phân công giảng dạy lớp học phần
        String lecturerId = getString(body, "lecturerId");
        // Giá trị thô của ID học kỳ được gửi từ client
        Object semesterIdObj = body.get("semesterId");
        // Giá trị thô của tổng số buổi học dự kiến từ client
        Object totalSessionsObj = body.get("totalSessions");
        // Giá trị thô của tổng số tiết học dự kiến từ client
        Object totalPeriodsObj = body.get("totalPeriods");
        // Đối tượng danh sách lịch học chi tiết các buổi gửi kèm từ client
        Object lessonsObj = body.get("lessons");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập tên lớp học phần!");
        }

        // Tìm môn học được chọn
        // Thực thể môn học gắn với lớp học phần sẽ được tạo
        Subject subject = null;
        // ID môn học sau khi chuyển đổi sang kiểu Long
        Long subId = parseLong(subjectId);
        if (subId != null) {
            subject = subjectRepository.findById(subId).orElse(null);
        }
        if (subject == null) {
            subject = subjectRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới!"));
        }

        // ID học kỳ áp dụng cho lớp học phần (tự động lấy học kỳ đầu tiên nếu không truyền)
        Long semesterId = parseLong(semesterIdObj);
        if (semesterId == null) {
            semesterId = semesterRepository.findAll().stream().findFirst().map(Semester::getId).orElse(null);
        }

        // Tổng số buổi học của lớp học phần (mặc định là 15 buổi nếu không truyền)
        Integer totalSessions = 15;
        if (totalSessionsObj != null && !totalSessionsObj.toString().isBlank()) {
            try {
                totalSessions = Integer.parseInt(totalSessionsObj.toString().trim());
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Tổng số buổi học phải là số nguyên dương!");
            }
            if (totalSessions <= 0) {
                throw new IllegalArgumentException("Tổng số buổi học phải lớn hơn 0!");
            }
        }

        // Tổng số tiết học của lớp học phần (mặc định bằng tổng số buổi nhân 3 tiết/buổi)
        Integer totalPeriods = totalSessions * 3;
        if (totalPeriodsObj != null && !totalPeriodsObj.toString().isBlank()) {
            try {
                totalPeriods = Integer.parseInt(totalPeriodsObj.toString());
            } catch (Exception ignored) {}
        }

        // Danh sách DTO chứa lịch học từng buổi của lớp học phần (null nếu không truyền danh sách buổi học)
        List<com.example.attendance.dto.CourseLessonDto> lessonDtos = null;
        // Kiểm tra nếu lessonsObj là danh sách rawList không rỗng thì trích xuất từng buổi học
        if (lessonsObj instanceof List<?> rawList && !rawList.isEmpty()) {
            lessonDtos = new ArrayList<>();
            // Duyệt qua từng phần tử item trong danh sách lịch học thô gửi từ client
            for (Object item : rawList) {
                // Kiểm tra nếu phần tử là Map m chứa thông tin ngày học, tiết bắt đầu và số tiết
                if (item instanceof Map<?, ?> m) {
                    // DTO lưu trữ thông tin cấu hình của một buổi học cụ thể
                    com.example.attendance.dto.CourseLessonDto dto = new com.example.attendance.dto.CourseLessonDto();
                    // Giá trị ngày diễn ra buổi học lấy từ Map dữ liệu buổi học
                    Object dateVal = m.get("lessonDate");
                    // Giá trị tiết bắt đầu của buổi học lấy từ Map dữ liệu buổi học
                    Object startVal = m.get("startPeriod");
                    // Giá trị số lượng tiết của buổi học lấy từ Map dữ liệu buổi học
                    Object numVal = m.get("numPeriods");
                    if (dateVal != null && !dateVal.toString().isBlank()) {
                        dto.setLessonDate(java.time.LocalDate.parse(dateVal.toString().trim()));
                    }
                    if (startVal != null && !startVal.toString().isBlank()) {
                        dto.setStartPeriod(Integer.parseInt(startVal.toString().trim()));
                    }
                    if (numVal != null && !numVal.toString().isBlank()) {
                        dto.setNumPeriods(Integer.parseInt(numVal.toString().trim()));
                    }
                    lessonDtos.add(dto);
                }
            }
        }

        // ID của giảng viên phụ trách dạng Long sau khi phân tích từ chuỗi lecturerId
        Long lecId = parseLong(lecturerId);
        // Thực thể lớp học phần vừa được khởi tạo và lưu trữ thông qua UserService
        Course created = userService.createCourseSection(subject.getId(), name, code, semesterId, lecId, totalSessions, totalPeriods, lessonDtos);
        return ResponseEntity.ok(toCourseMap(created));
    }

    /**
     * API khởi tạo hàng loạt nhiều lớp học phần kèm lịch học và danh sách sinh viên tùy chọn (chỉ dành cho ADMIN).
     * Thực thi all-or-nothing trong một transaction duy nhất thông qua UserService.createCourseSectionsBulk.
     */
    @PostMapping({"/admin/class-groups/bulk", "/courses/bulk"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createClassGroupsBulk(@RequestBody BulkCreateClassRequest request) {
        UserService.BulkCreateResult result = userService.createCourseSectionsBulk(request);
        List<Map<String, Object>> classMaps = result.courses().stream()
                .map(this::toCourseMap)
                .collect(Collectors.toList());

        Map<String, Object> response = new HashMap<>();
        response.put("createdCount", classMaps.size());
        response.put("totalLessons", result.totalLessons());
        response.put("totalStudentsEnrolled", result.totalStudentsEnrolled());
        response.put("totalAccountsCreated", result.totalAccountsCreated());
        response.put("message", "Khởi tạo thành công " + classMaps.size() + " lớp học phần!");
        response.put("classes", classMaps);
        return ResponseEntity.ok(response);
    }

    /**
     * API kiểm tra trước trùng lịch dạy của giảng viên với các lớp hiện có trong CSDL và giữa các lớp đang nhập.
     */
    @PostMapping("/admin/schedules/check-lecturer-conflicts")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> checkLecturerScheduleConflicts(
            @RequestBody LecturerConflictCheckRequest request) {
        return ResponseEntity.ok(userService.checkLecturerScheduleConflicts(request));
    }

    /**
     * API kiểm tra trước trùng lịch học của danh sách sinh viên với các lớp đã đăng ký hoặc các lớp đang nhập.
     */
    @PostMapping("/students/check-schedule-conflicts")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> checkStudentScheduleConflicts(
            @RequestBody StudentScheduleConflictCheckRequest request) {
        return ResponseEntity.ok(userService.checkStudentScheduleConflicts(request));
    }

    /**
     * API lấy danh sách toàn bộ sinh viên đã đăng ký trong một lớp học phần cụ thể (dành cho ADMIN và LECTURER).
     * Nhận mã lớp học phần classGroupId từ đường dẫn URL, ủy quyền cho UserService truy vấn danh sách sinh viên
     * kèm thông tin chuyên cần/cấm thi và trả về kết quả.
     *
     * @author baodang96
     */
    @GetMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getStudentsInClassGroup(@PathVariable String classGroupId) {
        return ResponseEntity.ok(userService.getStudentsInClassGroup(classGroupId));
    }

    /**
     * API thêm hàng loạt sinh viên vào một lớp học phần cụ thể từ danh sách DTO (dành cho ADMIN và LECTURER).
     * Nhận ID lớp học phần qua URL và danh sách StudentImportDto từ body request, gọi UserService thực hiện
     * ghi danh sinh viên vào lớp học phần và trả về thống kê kết quả thêm.
     *
     * @author baodang96
     */
    @PostMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> addStudentsToClassGroup(
            @PathVariable String classGroupId,
            @RequestBody List<StudentImportDto> dtos,
            @RequestParam(name = "acceptScheduleConflicts", defaultValue = "false") boolean acceptScheduleConflicts) {
        return ResponseEntity.ok(userService.importStudentsToClass(classGroupId, dtos, acceptScheduleConflicts));
    }

    /**
     * API cập nhật thông tin của một sinh viên trong phạm vi lớp học phần (dành cho ADMIN và LECTURER).
     * Kiểm tra quyền của người gọi từ Authentication: giảng viên chỉ được phép cập nhật trạng thái cấm thi (examBanned),
     * còn các thông tin hồ sơ gốc (họ tên, email, giới tính, lớp danh nghĩa) bắt buộc phải có quyền ROLE_ADMIN mới được sửa;
     * sau đó gọi UserService lưu thay đổi và trả về thông tin sinh viên đã cập nhật.
     *
     * @author baodang96
     */
    @PutMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> updateStudentInClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId,
            @RequestBody Map<String, Object> body,
            Authentication authentication) {
        // Họ và tên mới của sinh viên được gửi từ yêu cầu
        String name = getString(body, "name");
        // Địa chỉ email mới của sinh viên được gửi từ yêu cầu
        String email = getString(body, "email");
        // Giới tính mới của sinh viên được gửi từ yêu cầu
        String gender = getString(body, "gender");
        // Mã lớp danh nghĩa mới của sinh viên được gửi từ yêu cầu
        String classNominalId = getString(body, "classGroupId");
        // Trạng thái cấm thi mới của sinh viên trong lớp học phần
        Boolean examBanned = (Boolean) body.get("examBanned");

        // Cờ xác định người thực hiện yêu cầu hiện tại có quyền quản trị viên (ROLE_ADMIN) hay không
        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin && (name != null || email != null || gender != null || classNominalId != null)) {
            throw new org.springframework.security.access.AccessDeniedException("Chỉ quản trị viên mới có quyền chỉnh sửa thông tin người dùng!");
        }

        // Map chứa dữ liệu sinh viên trong lớp học phần sau khi cập nhật thành công
        Map<String, Object> updated = userService.updateStudentInClassGroup(classGroupId, studentId, name, email,
                gender, examBanned, classNominalId, isAdmin);
        return ResponseEntity.ok(updated);
    }

    /**
     * API xóa một sinh viên ra khỏi lớp học phần (hủy ghi danh sinh viên khỏi lớp, chỉ dành cho ADMIN).
     * Nhận ID lớp học phần và ID sinh viên từ đường dẫn URL, gọi UserService xóa liên kết ghi danh
     * và trả về thông báo xác nhận xóa thành công.
     *
     * @author baodang96
     */
    @DeleteMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> removeStudentFromClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId) {
        userService.removeStudentFromClassGroup(classGroupId, studentId);
        // Map chứa thông điệp phản hồi xác nhận đã xóa sinh viên khỏi lớp học phần
        Map<String, String> response = new HashMap<>();
        response.put("message", "Đã xóa sinh viên khỏi lớp học phần thành công!");
        return ResponseEntity.ok(response);
    }

    /**
     * API kiểm tra trước sự tồn tại của danh sách sinh viên trong hệ thống trước khi import (dành cho ADMIN và LECTURER).
     * Nhận danh sách StudentImportDto từ body request, gọi UserService đối chiếu mã sinh viên/email với DB
     * và trả về kết quả phân loại sinh viên đã tồn tại hay chưa tồn tại.
     *
     * @author baodang96
     */
    @PostMapping("/students/check-existence")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> checkStudentsExistence(@RequestBody List<StudentImportDto> dtos) {
        return ResponseEntity.ok(userService.checkStudentsExistence(dtos));
    }

    /**
     * API nhập (import) hoặc đăng ký hàng loạt tài khoản sinh viên vào hệ thống (dành cho ADMIN và LECTURER).
     * Nhận danh sách StudentImportDto từ body request, gọi UserService xử lý khởi tạo tài khoản hàng loạt
     * và trả về kết quả thống kê số lượng sinh viên được thêm thành công hoặc bị bỏ qua/lỗi.
     *
     * @author baodang96
     */
    @PostMapping({"/admin/students/import", "/students/register-batch"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> importStudents(@RequestBody List<StudentImportDto> dtos) {
        // Map kết quả thống kê quá trình nhập danh sách sinh viên hàng loạt từ UserService
        Map<String, Object> result = userService.importStudents(dtos);
        return ResponseEntity.ok(result);
    }

    /**
     * API tải xuống file mẫu CSV danh sách sinh viên để phục vụ chức năng import hàng loạt (dành cho ADMIN và LECTURER).
     * Tạo chuỗi nội dung CSV có ký tự BOM UTF-8 ở đầu file để hiển thị đúng tiếng Việt trên Excel kèm 45 dòng dữ liệu mẫu,
     * chuyển đổi sang mảng byte UTF-8 và trả về phản hồi file đính kèm mau_danh_sach_sinh_vien.csv.
     *
     * @author baodang96
     */
    @GetMapping({"/admin/students/template", "/classes/students/template"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> getStudentTemplate() {
        // Nội dung văn bản định dạng CSV (có BOM UTF-8) chứa tiêu đề cột và dữ liệu sinh viên mẫu
        String csvContent = "\uFEFFSTT,Mã Sinh Viên,Họ và Tên,Email,Giới Tính,Số Điện Thoại,Ngày Sinh,Lớp Danh Nghĩa\n" +
                "1,SV2025001,Nguyễn Văn An,an.nguyen2025@student.iuh.edu.vn,Nam,0903123001,2004-01-15,DHKTPM17A\n" +
                "2,SV2025002,Trần Thị Bình,binh.tran2025@student.iuh.edu.vn,Nữ,0903123002,2004-02-20,DHKTPM17A\n" +
                "3,SV2025003,Lê Hoàng Cường,cuong.le2025@student.iuh.edu.vn,Nam,0903123003,2004-03-12,DHKTPM17A\n" +
                "4,SV2025004,Phạm Minh Đức,duc.pham2025@student.iuh.edu.vn,Nam,0903123004,2004-04-05,DHKTPM17A\n" +
                "5,SV2025005,Vũ Thanh Em,em.vu2025@student.iuh.edu.vn,Nữ,0903123005,2004-05-18,DHKTPM17A\n" +
                "6,SV2025006,Đỗ Gia Phúc,phuc.do2025@student.iuh.edu.vn,Nam,0903123006,2004-06-22,DHKTPM17A\n" +
                "7,SV2025007,Hoàng Hương Giang,giang.hoang2025@student.iuh.edu.vn,Nữ,0903123007,2004-07-09,DHKTPM17A\n" +
                "8,SV2025008,Bùi Quốc Hùng,hung.bui2025@student.iuh.edu.vn,Nam,0903123008,2004-08-14,DHKTPM17A\n" +
                "9,SV2025009,Đặng Hải Yến,yen.dang2025@student.iuh.edu.vn,Nữ,0903123009,2004-09-25,DHKTPM17A\n" +
                "10,SV2025010,Hồ Đăng Khoa,khoa.ho2025@student.iuh.edu.vn,Nam,0903123010,2004-10-30,DHKTPM17A\n" +
                "11,SV2025011,Ngô Tùng Lâm,lam.ngo2025@student.iuh.edu.vn,Nam,0903123011,2004-11-11,DHKTPM17A\n" +
                "12,SV2025012,Dương Phương Nam,nam.duong2025@student.iuh.edu.vn,Nam,0903123012,2004-12-04,DHKTPM17A\n" +
                "13,SV2025013,Lý Kim Oanh,oanh.ly2025@student.iuh.edu.vn,Nữ,0903123013,2004-01-28,DHKTPM17B\n" +
                "14,SV2025014,Võ Thanh Phong,phong.vo2025@student.iuh.edu.vn,Nam,0903123014,2004-02-17,DHKTPM17B\n" +
                "15,SV2025015,Mai Minh Quân,quan.mai2025@student.iuh.edu.vn,Nam,0903123015,2004-03-29,DHKTPM17B\n" +
                "16,SV2025016,Đinh Thái Sơn,son.dinh2025@student.iuh.edu.vn,Nam,0903123016,2004-04-16,DHKTPM17B\n" +
                "17,SV2025017,Trịnh Cẩm Tú,tu.trinh2025@student.iuh.edu.vn,Nữ,0903123017,2004-05-21,DHKTPM17B\n" +
                "18,SV2025018,Lâm Phương Uyên,uyen.lam2025@student.iuh.edu.vn,Nữ,0903123018,2004-06-08,DHKTPM17B\n" +
                "19,SV2025019,Phan Quang Vinh,vinh.phan2025@student.iuh.edu.vn,Nam,0903123019,2004-07-19,DHKTPM17B\n" +
                "20,SV2025020,Đoàn Thanh Xuân,xuan.doan2025@student.iuh.edu.vn,Nữ,0903123020,2004-08-23,DHKTPM17B\n" +
                "21,SV2025021,Châu Gia Bảo,bao.chau2025@student.iuh.edu.vn,Nam,0903123021,2004-09-02,DHKTPM17B\n" +
                "22,SV2025022,Lương Diệu Châu,chau.luong2025@student.iuh.edu.vn,Nữ,0903123022,2004-10-15,DHKTPM17B\n" +
                "23,SV2025023,Hà Tiến Đạt,dat.ha2025@student.iuh.edu.vn,Nam,0903123023,2004-11-20,DHKTPM17B\n" +
                "24,SV2025024,Tạ Mỹ Duyên,duyen.ta2025@student.iuh.edu.vn,Nữ,0903123024,2004-12-14,DHKTPM17B\n" +
                "25,SV2025025,Cao Trọng Hiếu,hieu.cao2025@student.iuh.edu.vn,Nam,0903123025,2004-01-08,DHKTPM17C\n" +
                "26,SV2025026,Trương Thu Hà,ha.truong2025@student.iuh.edu.vn,Nữ,0903123026,2004-02-24,DHKTPM17C\n" +
                "27,SV2025027,Quách Tuấn Kiệt,kiet.quach2025@student.iuh.edu.vn,Nam,0903123027,2004-03-31,DHKTPM17C\n" +
                "28,SV2025028,Thái Trúc Linh,linh.thai2025@student.iuh.edu.vn,Nữ,0903123028,2004-04-11,DHKTPM17C\n" +
                "29,SV2025029,Nghiêm Đức Long,long.nghiem2025@student.iuh.edu.vn,Nam,0903123029,2004-05-06,DHKTPM17C\n" +
                "30,SV2025030,Liêu Tuyết Mai,mai.lieu2025@student.iuh.edu.vn,Nữ,0903123030,2004-06-17,DHKTPM17C\n" +
                "31,SV2025031,Hứa Đại Nghĩa,nghia.hua2025@student.iuh.edu.vn,Nam,0903123031,2004-07-28,DHKTPM17C\n" +
                "32,SV2025032,Tôn Thảo Nguyên,nguyen.ton2025@student.iuh.edu.vn,Nữ,0903123032,2004-08-09,DHKTPM17C\n" +
                "33,SV2025033,Diệp Vĩnh Phát,phat.diep2025@student.iuh.edu.vn,Nam,0903123033,2004-09-18,DHKTPM17C\n" +
                "34,SV2025034,Ôn Như Quỳnh,quynh.on2025@student.iuh.edu.vn,Nữ,0903123034,2004-10-27,DHKTPM17C\n" +
                "35,SV2025035,Triệu Hữu Tài,tai.trieu2025@student.iuh.edu.vn,Nam,0903123035,2004-11-03,DHKTPM17C\n" +
                "36,SV2025036,Doãn Phương Thảo,thao.doan2025@student.iuh.edu.vn,Nữ,0903123036,2004-12-22,DHKTPM17C\n" +
                "37,SV2025037,Bạch Thanh Thịnh,thinh.bach2025@student.iuh.edu.vn,Nam,0903123037,2004-01-19,DHKTPM17D\n" +
                "38,SV2025038,Văn Thủy Tiên,tien.van2025@student.iuh.edu.vn,Nữ,0903123038,2004-02-13,DHKTPM17D\n" +
                "39,SV2025039,Khổng Minh Toàn,toan.khong2025@student.iuh.edu.vn,Nam,0903123039,2004-03-07,DHKTPM17D\n" +
                "40,SV2025040,Ân Bảo Trân,tran.an2025@student.iuh.edu.vn,Nữ,0903123040,2004-04-26,DHKTPM17D\n" +
                "41,SV2025041,Lưu Quốc Trung,trung.luu2025@student.iuh.edu.vn,Nam,0903123041,2004-05-14,DHKTPM17D\n" +
                "42,SV2025042,Cù Thúy Vy,vy.cu2025@student.iuh.edu.vn,Nữ,0903123042,2004-06-30,DHKTPM17D\n" +
                "43,SV2025043,Thạch Hoàng Vũ,vu.thach2025@student.iuh.edu.vn,Nam,0903123043,2004-07-12,DHKTPM17D\n" +
                "44,SV2025044,Nông Hải Đăng,dang.nong2025@student.iuh.edu.vn,Nam,0903123044,2004-08-21,DHKTPM17D\n" +
                "45,SV2025045,Trần Thục Đoan,doan.tran2025@student.iuh.edu.vn,Nữ,0903123045,2004-09-05,DHKTPM17D\n";

        // Mảng byte mã hóa UTF-8 của nội dung CSV dùng để truyền tải trong phần thân HTTP response
        byte[] bytes = csvContent.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_danh_sach_sinh_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    /**
     * API lấy danh sách tất cả các giảng viên hiện có trong hệ thống.
     * Lấy toàn bộ danh sách người dùng từ UserService, lọc những người dùng có vai trò là LECTURER,
     * trích xuất các trường cơ bản (id, name, email) sang danh sách Map và trả về kết quả.
     *
     * @author baodang96
     */
    @GetMapping("/lecturers")
    public ResponseEntity<List<Map<String, Object>>> getLecturers() {
        // Danh sách các thực thể người dùng có vai trò là giảng viên (LECTURER)
        List<User> lecturers = userService.getAllUsers().stream()
                .filter(u -> u.getRole() == Role.LECTURER)
                .collect(Collectors.toList());

        // Danh sách thông tin tóm tắt của các giảng viên (id, họ tên, email) dưới dạng Map
        List<Map<String, Object>> result = lecturers.stream().map(l -> {
            // Map lưu trữ thông tin định danh và liên hệ cơ bản của từng giảng viên
            Map<String, Object> map = new HashMap<>();
            map.put("id", l.getId());
            map.put("name", l.getName());
            map.put("email", l.getEmail());
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi thực thể lớp học phần (Course) sang cấu trúc Map để trả về JSON cho frontend.
     * Trích xuất đầy đủ thông tin lớp học phần, môn học, khoa, số buổi, số tiết, sĩ số sinh viên đăng ký
     * (đếm từ StudentEnrollmentRepository), học kỳ, giảng viên phụ trách và trạng thái hoạt động của lớp.
     *
     * @author baodang96
     */
    private Map<String, Object> toCourseMap(Course c) {
        // Map chứa toàn bộ các thuộc tính của lớp học phần đã được làm phẳng cho giao diện sử dụng
        Map<String, Object> map = new HashMap<>();
        map.put("id", c.getId());
        map.put("classGroupId", c.getId()); // alias
        map.put("name", c.getName()); // Tên lớp học phần (vd: DHKTPM17A - Nhóm 1)
        map.put("code", c.getCode());
        map.put("courseCode", c.getCode());
        map.put("courseName", c.getSubject() != null ? c.getSubject().getName() : "");
        map.put("subjectName", c.getSubject() != null ? c.getSubject().getName() : "");
        map.put("subjectCode", c.getSubject() != null ? c.getSubject().getCode() : "");
        map.put("departmentName", (c.getSubject() != null && c.getSubject().getDepartment() != null)
                ? c.getSubject().getDepartment().getName() : "");
        map.put("totalSessions", c.getTotalSessions());
        map.put("totalPeriods", c.getTotalPeriods());
        map.put("studentCount", studentEnrollmentRepository.countByCourseId(c.getId()));
        map.put("semester", c.getSemester() != null ? c.getSemester().getName() : "HK2-2026");
        map.put("semesterName", c.getSemester() != null ? c.getSemester().getName() : "");
        map.put("semesterId", c.getSemester() != null ? c.getSemester().getId() : null);
        map.put("lecturerName", c.getLecturer() != null ? c.getLecturer().getName() : "");
        map.put("lecturerId", c.getLecturer() != null ? c.getLecturer().getId() : null);
        map.put("isActive", c.calculateIsActive());
        map.put("status", c.getStatus());
        return map;
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi thực thể người dùng (User) sang cấu trúc Map để trả về JSON an toàn (ẩn mật khẩu).
     * Tổng hợp thông tin cá nhân, lớp danh nghĩa (chỉ áp dụng nếu vai trò là STUDENT), thông tin khoa,
     * vai trò, trạng thái tài khoản, mã sinh viên và thời gian tạo/cập nhật bản ghi.
     *
     * @author baodang96
     */
    private Map<String, Object> toUserMap(User user) {
        // Map lưu trữ các trường thông tin hồ sơ người dùng sẽ trả về cho phía client
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("gender", user.getGender() != null ? user.getGender() : "Nam");
        map.put("phone", user.getPhone() != null ? user.getPhone() : "");
        map.put("dob", user.getDob() != null ? user.getDob().toString() : "");
        // Cờ kiểm tra người dùng có phải là sinh viên hay không để hiển thị thông tin lớp danh nghĩa
        boolean isStudent = user.getRole() == Role.STUDENT;
        map.put("classGroupId", (isStudent && user.getClassGroup() != null) ? user.getClassGroup().getId() : null);
        map.put("classGroupName", (isStudent && user.getClassGroup() != null) ? user.getClassGroup().getName() : "");
        Department effectiveDept = user.getDepartment() != null
                ? user.getDepartment()
                : (user.getClassGroup() != null ? user.getClassGroup().getDepartment() : null);
        map.put("departmentId", effectiveDept != null ? effectiveDept.getId() : null);
        map.put("departmentName", effectiveDept != null ? effectiveDept.getName() : "");
        map.put("departmentCode", effectiveDept != null ? effectiveDept.getCode() : "");
        map.put("role", user.getRole().name());
        map.put("status", user.getStatus() != null ? user.getStatus() : true);
        // Mã số sinh viên của người dùng dùng để ánh xạ cho cả hai khóa studentCode và studentId
        String studentCode = user.getStudentCode();
        map.put("studentCode", studentCode);
        map.put("studentId", studentCode);
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        return map;
    }

    /**
     * Hàm tiện ích nội bộ trích xuất giá trị chuỗi đã cắt khoảng trắng hai đầu từ một Map theo khóa key.
     * Nếu Map bị null, không chứa khóa tương ứng hoặc giá trị tại khóa là null thì trả về null an toàn.
     *
     * @author baodang96
     */
    private String getString(Map<String, Object> map, String key) {
        if (map == null || !map.containsKey(key)) return null;
        // Giá trị đối tượng thô lấy ra từ Map theo tên khóa key
        Object val = map.get(key);
        return val != null ? val.toString().trim() : null;
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi an toàn một đối tượng bất kỳ (Number hoặc chuỗi số) sang kiểu Long.
     * Hỗ trợ ép kiểu trực tiếp nếu val là Number hoặc phân tích từ chuỗi đã cắt khoảng trắng; trả về null nếu rỗng hoặc lỗi định dạng.
     *
     * @author baodang96
     */
    private Long parseLong(Object val) {
        if (val == null) return null;
        if (val instanceof Number) return ((Number) val).longValue();
        // Chuỗi biểu diễn giá trị sau khi loại bỏ khoảng trắng thừa ở hai đầu để phân tích sang kiểu Long
        String s = val.toString().trim();
        if (s.isBlank()) return null;
        try {
            return Long.parseLong(s);
        } catch (Exception e) {
            return null;
        }
    }
}
