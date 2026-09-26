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

    public UserController(UserService userService, ClassGroupRepository classGroupRepository,
                          CourseRepository courseRepository) {
        this.userService = userService;
        this.classGroupRepository = classGroupRepository;
        this.courseRepository = courseRepository;
    }

    @GetMapping("/users/me")
    public ResponseEntity<Map<String, Object>> getCurrentUser(Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(toUserMap(user));
    }

    @GetMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        List<Map<String, Object>> users = userService.getAllUsers().stream()
                .map(this::toUserMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
    }

    @PostMapping("/admin/students/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> importStudents(@RequestBody List<StudentImportDto> dtos) {
        Map<String, Object> result = userService.importStudents(dtos);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/admin/students/template")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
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
            @RequestBody Map<String, Object> body) {
        String name = (String) body.get("name");
        String email = (String) body.get("email");
        String gender = (String) body.get("gender");
        Boolean examBanned = (Boolean) body.get("examBanned");

        Map<String, Object> updated = userService.updateStudentInClassGroup(classGroupId, studentId, name, email, gender, examBanned);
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

    private Map<String, Object> toUserMap(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("gender", user.getGender() != null ? user.getGender() : "Nam");
        map.put("role", user.getRole().name());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }
}

