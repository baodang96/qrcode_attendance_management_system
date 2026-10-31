package com.example.attendance.controller;

import com.example.attendance.dto.AnnouncementRequest;
import com.example.attendance.dto.AnnouncementResponse;
import com.example.attendance.entity.User;
import com.example.attendance.service.AnnouncementService;
import com.example.attendance.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {

    private final AnnouncementService announcementService;
    private final UserService userService;

    public AnnouncementController(AnnouncementService announcementService, UserService userService) {
        this.announcementService = announcementService;
        this.userService = userService;
    }

    /**
     * Giảng viên hoặc Admin tạo thông báo cho 1 hoặc nhiều lớp
     */
    @PostMapping
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AnnouncementResponse> createAnnouncement(
            @Valid @RequestBody AnnouncementRequest request,
            Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.createAnnouncement(user, request));
    }

    /**
     * Lấy các thông báo do giảng viên hoặc admin đã gửi
     */
    @GetMapping("/lecturer")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<AnnouncementResponse>> getLecturerAnnouncements(Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.getAnnouncementsByLecturer(user.getId()));
    }

    /**
     * Sinh viên xem các thông báo của các lớp mình tham gia
     */
    @GetMapping("/student")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<AnnouncementResponse>> getStudentAnnouncements(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication authentication) {
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.getAnnouncementsForStudent(user.getId(), page, size));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }
}
