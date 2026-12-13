package com.example.attendance.controller;

import com.example.attendance.entity.User;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.service.AiAttendanceContextService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Internal REST endpoint consumed exclusively by ai-assistant-service (protected by X-Internal-Api-Key)
 * so AI can obtain role-scoped attendance context without accessing Core database tables directly.
 */
@RestController
@RequestMapping("/internal/ai")
public class InternalAiContextController {

    private final UserRepository userRepository;
    private final AiAttendanceContextService attendanceContextService;

    public InternalAiContextController(
            UserRepository userRepository,
            AiAttendanceContextService attendanceContextService) {
        this.userRepository = userRepository;
        this.attendanceContextService = attendanceContextService;
    }

    @GetMapping("/attendance-context")
    public ResponseEntity<InternalAttendanceContextResponse> getAttendanceContext(@RequestParam Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));

        String contextText = attendanceContextService.buildContext(user);
        return ResponseEntity.ok(new InternalAttendanceContextResponse(
                String.valueOf(user.getId()),
                user.getRole() != null ? user.getRole().name() : "",
                user.getName(),
                user.getEmail(),
                contextText
        ));
    }

    public record InternalAttendanceContextResponse(
            String userId,
            String role,
            String fullName,
            String email,
            String contextText
    ) {
    }
}
