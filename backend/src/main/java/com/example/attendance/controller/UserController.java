package com.example.attendance.controller;

import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.User;
import com.example.attendance.repository.ClassGroupRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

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

    @GetMapping("/class-groups")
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

    @GetMapping("/courses")
    public ResponseEntity<List<Course>> getCourses() {
        return ResponseEntity.ok(courseRepository.findAll());
    }

    private Map<String, Object> toUserMap(User user) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("role", user.getRole().name());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }
}
