package com.example.attendance.controller;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.User;
import com.example.attendance.repository.ClassGroupRepository;
import com.example.attendance.repository.CourseRepository;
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

import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.repository.SemesterRepository;

@RestController
@RequestMapping("/api")
public class UserController {

    private final UserService userService;
    private final ClassGroupRepository classGroupRepository;
    private final CourseRepository courseRepository;
    private final SemesterRepository semesterRepository;
    private final com.example.attendance.repository.StudentEnrollmentRepository studentEnrollmentRepository;

    public UserController(UserService userService, ClassGroupRepository classGroupRepository,
            CourseRepository courseRepository,
            SemesterRepository semesterRepository,
            com.example.attendance.repository.StudentEnrollmentRepository studentEnrollmentRepository) {
        this.userService = userService;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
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
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        User updated = userService.updateUserProfile(userId, name, gender, phone, dob);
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
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;

        Role role = Role.STUDENT;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User created = userService.createUser(name, email, password, role, gender, phone, dob);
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
        java.time.LocalDate dob = (dobStr != null && !dobStr.isBlank()) ? java.time.LocalDate.parse(dobStr) : null;
        Boolean status = (Boolean) body.get("status");

        Role role = null;
        if (roleStr != null && !roleStr.isBlank()) {
            try {
                role = Role.valueOf(roleStr.toUpperCase());
            } catch (Exception ignored) {}
        }

        User updated = userService.updateUser(id, name, email, role, gender, phone, dob, status);
        return ResponseEntity.ok(toUserMap(updated));
    }

    @DeleteMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteUser(@PathVariable String id) {
        User deleted = userService.softDeleteUser(id);
        return ResponseEntity.ok(toUserMap(deleted));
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
        String csvContent = "\uFEFFSTT,Mã Sinh Viên,Họ và Tên,Email,Giới Tính,Lớp Học Phần\n" +
                "1,SV2025001,Nguyễn Văn An,an.nguyen@student.iuh.edu.vn,Nam,DHKTPM16A\n" +
                "2,SV2025002,Trần Thị Bình,binh.tran@student.iuh.edu.vn,Nữ,DHKTPM16A\n" +
                "3,SV2025003,Lê Hoàng Cường,cuong.le@student.iuh.edu.vn,Nam,DHKTPM16A\n" +
                "4,SV2025004,Phạm Minh Đức,duc.pham@student.iuh.edu.vn,Nam,DHKTPM16B\n" +
                "5,SV2025005,Vũ Thanh Em,em.vu@student.iuh.edu.vn,Nữ,DHKTPM16B\n";

        byte[] bytes = csvContent.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_danh_sach_sinh_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }

    @GetMapping("/class-groups")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getClassGroups(Authentication authentication) {
        String userId = authentication.getName();
        User user = userService.getUserById(userId);

        if (user.getRole() == Role.STUDENT) {
            List<com.example.attendance.entity.StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(userId);
            List<Map<String, Object>> result = new ArrayList<>();
            for (com.example.attendance.entity.StudentEnrollment e : enrollments) {
                ClassGroup g = e.getClassGroup();
                Map<String, Object> map = new HashMap<>();
                map.put("id", g.getId());
                map.put("name", g.getName());
                map.put("courseName", g.getCourse().getName());
                map.put("courseCode", g.getCourse().getCode());
                map.put("totalSessions", g.getCourse().getTotalSessions());
                map.put("semester",
                        g.getCourse().getSemester() != null ? g.getCourse().getSemester().getName() : "HK2-2026");
                map.put("lecturerName", g.getLecturer().getName());
                map.put("examBanned", e.getExamBanned());
                result.add(map);
            }
            return ResponseEntity.ok(result);
        }

        List<ClassGroup> groups;
        switch (user.getRole()) {
            case ADMIN -> groups = classGroupRepository.findAll();
            case LECTURER -> groups = classGroupRepository.findByLecturerId(userId);
            default -> groups = List.of();
        }

        List<Map<String, Object>> result = groups.stream().map(g -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", g.getId());
            map.put("name", g.getName());
            map.put("courseName", g.getCourse().getName());
            map.put("courseCode", g.getCourse().getCode());
            map.put("totalSessions", g.getCourse().getTotalSessions());
            map.put("semester",
                    g.getCourse().getSemester() != null ? g.getCourse().getSemester().getName() : "HK2-2026");
            map.put("lecturerName", g.getLecturer().getName());
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @PostMapping("/admin/class-groups")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createClassGroup(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String courseId = body.get("courseId");
        String lecturerId = body.get("lecturerId");

        ClassGroup created = userService.createClassGroup(name, courseId, lecturerId);

        Map<String, Object> map = new HashMap<>();
        map.put("id", created.getId());
        map.put("name", created.getName());
        map.put("courseName", created.getCourse().getName());
        map.put("courseCode", created.getCourse().getCode());
        map.put("lecturerName", created.getLecturer().getName());
        return ResponseEntity.ok(map);
    }

    @GetMapping("/class-groups/{classGroupId}/students")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<List<Map<String, Object>>> getStudentsInClassGroup(@PathVariable String classGroupId) {
        return ResponseEntity.ok(userService.getStudentsInClassGroup(classGroupId));
    }

    @PostMapping("/class-groups/{classGroupId}/students")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> addStudentsToClassGroup(
            @PathVariable String classGroupId,
            @RequestBody List<StudentImportDto> dtos) {
        return ResponseEntity.ok(userService.importStudentsToClass(classGroupId, dtos));
    }

    @PutMapping("/class-groups/{classGroupId}/students/{studentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> updateStudentInClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId,
            @RequestBody Map<String, Object> body,
            Authentication authentication) {
        String name = (String) body.get("name");
        String email = (String) body.get("email");
        String gender = (String) body.get("gender");
        Boolean examBanned = (Boolean) body.get("examBanned");

        boolean isAdmin = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin && (name != null || email != null || gender != null)) {
            throw new org.springframework.security.access.AccessDeniedException("Chỉ quản trị viên mới có quyền chỉnh sửa thông tin người dùng!");
        }

        Map<String, Object> updated = userService.updateStudentInClassGroup(classGroupId, studentId, name, email,
                gender, examBanned);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/class-groups/{classGroupId}/students/{studentId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> removeStudentFromClassGroup(
            @PathVariable String classGroupId,
            @PathVariable String studentId) {
        userService.removeStudentFromClassGroup(classGroupId, studentId);
        Map<String, String> response = new HashMap<>();
        response.put("message", "Đã xóa sinh viên khỏi lớp học phần thành công!");
        return ResponseEntity.ok(response);
    }

    @GetMapping("/courses")
    public ResponseEntity<List<Course>> getCourses() {
        return ResponseEntity.ok(courseRepository.findAll());
    }

    @PostMapping("/courses")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Course> createCourse(@RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        String code = (String) body.get("code");
        Object semesterIdObj = body.get("semesterId");
        Object totalSessionsObj = body.get("totalSessions");

        Semester semester = null;
        if (semesterIdObj != null && !semesterIdObj.toString().isBlank()) {
            Long semId = Long.parseLong(semesterIdObj.toString());
            semester = semesterRepository.findById(semId).orElse(null);
        }

        Integer totalSessions = 15;
        if (totalSessionsObj != null && !totalSessionsObj.toString().isBlank()) {
            try {
                totalSessions = Integer.parseInt(totalSessionsObj.toString());
            } catch (NumberFormatException ignored) {}
        }

        Course course = new Course(name, code, semester, totalSessions);
        return ResponseEntity.ok(courseRepository.save(course));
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

    private Map<String, Object> toUserMap(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("gender", user.getGender() != null ? user.getGender() : "Nam");
        map.put("phone", user.getPhone() != null ? user.getPhone() : "");
        map.put("dob", user.getDob() != null ? user.getDob().toString() : "");
        map.put("role", user.getRole().name());
        map.put("status", user.getStatus() != null ? user.getStatus() : true);
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        return map;
    }
}
