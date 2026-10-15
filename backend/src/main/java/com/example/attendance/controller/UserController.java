package com.example.attendance.controller;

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

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class UserController {

    private final UserService userService;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final DepartmentRepository departmentRepository;
    private final SubjectRepository subjectRepository;
    private final SemesterRepository semesterRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;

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

    @GetMapping("/users/me")
    public ResponseEntity<Map<String, Object>> getCurrentUser(Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(toUserMap(user));
    }

    @PutMapping("/users/me")
    public ResponseEntity<Map<String, Object>> updateCurrentUser(
            Authentication authentication,
            @RequestBody Map<String, String> body) {
        String userId = authentication.getName();
        String name = body.get("name");
        String gender = body.get("gender");
        String phone = body.get("phone");
        String dobStr = body.get("dob");
        String classGroupId = body.get("classGroupId");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        User updated = userService.updateUserProfile(userId, name, gender, phone, dob, classGroupId);
        return ResponseEntity.ok(toUserMap(updated));
    }

    @GetMapping("/admin/users")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        List<Map<String, Object>> users = userService.getAllUsers().stream()
                .map(this::toUserMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @PostMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String email = body.get("email");
        String password = body.get("password");
        String roleStr = body.get("role");
        String gender = body.get("gender");
        String phone = body.get("phone");
        String dobStr = body.get("dob");
        String classGroupId = body.get("classGroupId");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        Role role = Role.STUDENT;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User created = userService.createUser(name, email, password, role, gender, phone, dob, classGroupId);
        return ResponseEntity.ok(toUserMap(created));
    }

    @PutMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateUser(@PathVariable String id, @RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        String email = (String) body.get("email");
        String roleStr = (String) body.get("role");
        String gender = (String) body.get("gender");
        String phone = (String) body.get("phone");
        String dobStr = (String) body.get("dob");
        String classGroupId = (String) body.get("classGroupId");
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        Boolean status = (Boolean) body.get("status");

        Role role = null;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User updated = userService.updateUser(id, name, email, role, gender, phone, dob, status, classGroupId);
        return ResponseEntity.ok(toUserMap(updated));
    }

    @DeleteMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteUser(@PathVariable String id) {
        User deleted = userService.softDeleteUser(id);
        return ResponseEntity.ok(toUserMap(deleted));
    }

    // ==========================================
    // DEPARTMENTS (KHOA)
    // ==========================================
    @GetMapping("/departments")
    public ResponseEntity<List<Department>> getDepartments() {
        return ResponseEntity.ok(departmentRepository.findAll());
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Department> createDepartment(@RequestBody Map<String, String> body) {
        String code = body.get("code");
        String name = body.get("name");
        if (code == null || code.isBlank() || name == null || name.isBlank()) {
            throw new IllegalArgumentException("Mã khoa và tên khoa không được để trống!");
        }
        if (departmentRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã khoa đã tồn tại: " + code);
        }
        Department dept = new Department(code.trim().toUpperCase(), name.trim());
        return ResponseEntity.ok(departmentRepository.save(dept));
    }

    // ==========================================
    // SUBJECTS (MÔN HỌC)
    // ==========================================
    @GetMapping("/subjects")
    public ResponseEntity<List<Map<String, Object>>> getSubjects(@RequestParam(required = false) String departmentId) {
        List<Subject> subjects = (departmentId != null && !departmentId.isBlank())
                ? subjectRepository.findByDepartmentId(departmentId)
                : subjectRepository.findAll();

        List<Map<String, Object>> result = subjects.stream().map(s -> {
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

    @PostMapping("/subjects")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Subject> createSubject(@RequestBody Map<String, Object> body) {
        String code = (String) body.get("code");
        String name = (String) body.get("name");
        String departmentId = (String) body.get("departmentId");
        Object creditsObj = body.get("credits");

        if (code == null || code.isBlank() || name == null || name.isBlank() || departmentId == null || departmentId.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập đầy đủ mã môn, tên môn và chọn khoa!");
        }
        if (subjectRepository.existsByCode(code.trim().toUpperCase())) {
            throw new IllegalArgumentException("Mã môn học đã tồn tại: " + code);
        }

        Department dept = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new IllegalArgumentException("Khoa không tồn tại: " + departmentId));

        int credits = 3;
        if (creditsObj != null) {
            try {
                credits = Integer.parseInt(creditsObj.toString());
            } catch (Exception ignored) {}
        }

        Subject subject = new Subject(code.trim().toUpperCase(), name.trim(), dept, credits);
        return ResponseEntity.ok(subjectRepository.save(subject));
    }

    // ==========================================
    // NOMINAL CLASSES (LỚP DANH NGHĨA)
    // ==========================================
    @GetMapping({"/nominal-classes", "/admin/nominal-classes"})
    public ResponseEntity<List<Map<String, Object>>> getNominalClasses() {
        List<ClassGroup> groups = classGroupRepository.findAll();
        List<Map<String, Object>> result = groups.stream().map(g -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", g.getId());
            map.put("name", g.getName());
            map.put("departmentId", g.getDepartment() != null ? g.getDepartment().getId() : null);
            map.put("departmentName", g.getDepartment() != null ? g.getDepartment().getName() : "");
            return map;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping({"/nominal-classes", "/admin/nominal-classes"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ClassGroup> createNominalClass(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String departmentId = body.get("departmentId");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Tên lớp danh nghĩa không được để trống!");
        }
        if (classGroupRepository.existsByName(name.trim())) {
            throw new IllegalArgumentException("Lớp danh nghĩa đã tồn tại: " + name);
        }

        Department dept = (departmentId != null && !departmentId.isBlank())
                ? departmentRepository.findById(departmentId).orElse(null)
                : null;

        ClassGroup cg = new ClassGroup(name.trim(), dept);
        return ResponseEntity.ok(classGroupRepository.save(cg));
    }

    // ==========================================
    // COURSES & CLASS GROUPS (HỌC PHẦN / LỚP HỌC PHẦN)
    // ==========================================
    @GetMapping({"/class-groups", "/courses"})
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getClassGroups(Authentication authentication) {
        String userId = authentication.getName();
        User user = userService.getUserById(userId);

        if (user.getRole() == Role.STUDENT) {
            List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(userId);
            List<Map<String, Object>> result = new ArrayList<>();
            for (StudentEnrollment e : enrollments) {
                Course c = e.getCourse();
                Map<String, Object> map = toCourseMap(c);
                map.put("examBanned", e.getExamBanned());
                result.add(map);
            }
            return ResponseEntity.ok(result);
        }

        List<Course> courses;
        switch (user.getRole()) {
            case ADMIN -> courses = courseRepository.findAll();
            case LECTURER -> courses = courseRepository.findByLecturerId(userId);
            default -> courses = List.of();
        }

        List<Map<String, Object>> result = courses.stream()
                .map(this::toCourseMap)
                .collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @PostMapping({"/admin/class-groups", "/courses"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createClassGroup(@RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        String subjectId = (String) body.get("subjectId");
        if (subjectId == null || subjectId.isBlank()) {
            subjectId = (String) body.get("courseId"); // legacy fallback
        }
        String code = (String) body.get("code");
        String lecturerId = (String) body.get("lecturerId");
        Object semesterIdObj = body.get("semesterId");
        Object totalSessionsObj = body.get("totalSessions");

        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập tên lớp học phần!");
        }

        // Tìm môn học được chọn
        Subject subject = null;
        if (subjectId != null && !subjectId.isBlank()) {
            subject = subjectRepository.findById(subjectId).orElse(null);
        }
        if (subject == null) {
            subject = subjectRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới!"));
        }

        Long semesterId = null;
        if (semesterIdObj != null && !semesterIdObj.toString().isBlank()) {
            try {
                semesterId = Long.parseLong(semesterIdObj.toString());
            } catch (Exception ignored) {}
        }
        if (semesterId == null) {
            semesterId = semesterRepository.findAll().stream().findFirst().map(Semester::getId).orElse(null);
        }

        Integer totalSessions = 15;
        if (totalSessionsObj != null && !totalSessionsObj.toString().isBlank()) {
            try {
                totalSessions = Integer.parseInt(totalSessionsObj.toString());
            } catch (Exception ignored) {}
        }

        Course created = userService.createCourseSection(subject.getId(), name, code, semesterId, lecturerId, totalSessions);
        return ResponseEntity.ok(toCourseMap(created));
    }

    @GetMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getStudentsInClassGroup(@PathVariable String classGroupId) {
        return ResponseEntity.ok(userService.getStudentsInClassGroup(classGroupId));
    }

    @PostMapping({"/class-groups/{classGroupId}/students", "/classes/{classGroupId}/students"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> addStudentsToClassGroup(
            @PathVariable String classGroupId,
            @RequestBody List<StudentImportDto> dtos) {
        return ResponseEntity.ok(userService.importStudentsToClass(classGroupId, dtos));
    }

    @PutMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> updateStudentInClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId,
            @RequestBody Map<String, Object> body,
            Authentication authentication) {
        String name = (String) body.get("name");
        String email = (String) body.get("email");
        String gender = (String) body.get("gender");
        String classNominalId = (String) body.get("classGroupId");
        Boolean examBanned = (Boolean) body.get("examBanned");

        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin && (name != null || email != null || gender != null || classNominalId != null)) {
            throw new org.springframework.security.access.AccessDeniedException("Chỉ quản trị viên mới có quyền chỉnh sửa thông tin người dùng!");
        }

        Map<String, Object> updated = userService.updateStudentInClassGroup(classGroupId, studentId, name, email,
                gender, examBanned, classNominalId, isAdmin);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping({"/class-groups/{classGroupId}/students/{studentId}", "/classes/{classGroupId}/students/{studentId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> removeStudentFromClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId) {
        userService.removeStudentFromClassGroup(classGroupId, studentId);
        Map<String, String> response = new HashMap<>();
        response.put("message", "Đã xóa sinh viên khỏi lớp học phần thành công!");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/admin/students/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> importStudents(@RequestBody List<StudentImportDto> dtos) {
        Map<String, Object> result = userService.importStudents(dtos);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/admin/students/template")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<byte[]> getStudentTemplate() {
        String csvContent = "\uFEFFSTT,Mã Sinh Viên,Họ và Tên,Email,Giới Tính,Lớp Danh Nghĩa\n" +
                "1,SV2025001,Nguyễn Văn An,an.nguyen@student.iuh.edu.vn,Nam,DHKTPM17A\n" +
                "2,SV2025002,Trần Thị Bình,binh.tran@student.iuh.edu.vn,Nữ,DHKTPM17A\n" +
                "3,SV2025003,Lê Hoàng Cường,cuong.le@student.iuh.edu.vn,Nam,DHKTPM17A\n" +
                "4,SV2025004,Phạm Minh Đức,duc.pham@student.iuh.edu.vn,Nam,DHKTPM17B\n" +
                "5,SV2025005,Vũ Thanh Em,em.vu@student.iuh.edu.vn,Nữ,DHKTPM17B\n";

        byte[] bytes = csvContent.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_danh_sach_sinh_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    @GetMapping("/lecturers")
    public ResponseEntity<List<Map<String, Object>>> getLecturers() {
        List<User> lecturers = userService.getAllUsers().stream()
                .filter(u -> u.getRole() == Role.LECTURER)
                .collect(Collectors.toList());

        List<Map<String, Object>> result = lecturers.stream().map(l -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", l.getId());
            map.put("name", l.getName());
            map.put("email", l.getEmail());
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    private Map<String, Object> toCourseMap(Course c) {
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
        map.put("semester", c.getSemester() != null ? c.getSemester().getName() : "HK2-2026");
        map.put("lecturerName", c.getLecturer() != null ? c.getLecturer().getName() : "");
        map.put("isActive", c.calculateIsActive());
        map.put("status", c.getStatus());
        return map;
    }

    private Map<String, Object> toUserMap(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("gender", user.getGender() != null ? user.getGender() : "Nam");
        map.put("phone", user.getPhone() != null ? user.getPhone() : "");
        map.put("dob", user.getDob() != null ? user.getDob().toString() : "");
        map.put("classGroupId", user.getClassGroup() != null ? user.getClassGroup().getId() : null);
        map.put("classGroupName", user.getClassGroup() != null ? user.getClassGroup().getName() : "");
        map.put("role", user.getRole().name());
        map.put("status", user.getStatus() != null ? user.getStatus() : true);
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        return map;
    }
}
