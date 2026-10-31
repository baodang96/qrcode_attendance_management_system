package com.example.attendance.controller;

import com.example.attendance.dto.*;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.service.AttendanceScoreService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class AttendanceScoreController {

    private final AttendanceScoreService scoreService;
    private final StudentEnrollmentRepository enrollmentRepository;

    public AttendanceScoreController(AttendanceScoreService scoreService,
                                     StudentEnrollmentRepository enrollmentRepository) {
        this.scoreService = scoreService;
        this.enrollmentRepository = enrollmentRepository;
    }

    @GetMapping("/classes/{classGroupId}/score-config")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN', 'STUDENT')")
    public ResponseEntity<ScoreConfigResponse> getScoreConfig(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getConfig(classGroupId));
    }

    @PutMapping("/classes/{classGroupId}/score-config")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ScoreConfigResponse> saveScoreConfig(
            @PathVariable String classGroupId,
            @Valid @RequestBody ScoreConfigRequest request) {
        return ResponseEntity.ok(scoreService.saveOrUpdateConfig(classGroupId, request));
    }

    @GetMapping("/classes/{classGroupId}/scores")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<StudentScoreSummary>> getClassScores(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getScoresForClassGroup(classGroupId));
    }

    @PostMapping("/classes/{classGroupId}/scores/calculate")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<Void> calculateClassScores(@PathVariable String classGroupId) {
        scoreService.calculateScoresForClassGroup(classGroupId);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/sessions/{sessionId}/scores/{studentId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AttendanceScoreResponse> adjustStudentScore(
            @PathVariable String sessionId,
            @PathVariable String studentId,
            @Valid @RequestBody AdjustScoreRequest request,
            Authentication authentication) {
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(scoreService.adjustScore(sessionId, studentId, request, lecturerId));
    }

    @GetMapping("/classes/{classGroupId}/scores/statistics")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ClassScoreStatistics> getClassStatistics(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getClassStatistics(classGroupId));
    }

    @GetMapping("/scores/my/{classGroupId}")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<StudentScoreSummary> getMyScoreInClass(
            @PathVariable String classGroupId,
            Authentication authentication) {
        String studentId = authentication.getName();
        return ResponseEntity.ok(scoreService.getScoresForStudentInClass(studentId, classGroupId));
    }

    @GetMapping("/scores/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<StudentScoreSummary>> getMyAllScores(Authentication authentication) {
        String studentId = authentication.getName();
        Long sid = null;
        try {
            sid = Long.parseLong(studentId);
        } catch (Exception ignored) {}
        List<StudentEnrollment> enrollments = (sid != null)
                ? enrollmentRepository.findByStudentId(sid)
                : List.of();
        List<StudentScoreSummary> summaries = enrollments.stream()
                .map(e -> scoreService.getScoresForStudentInClass(studentId, String.valueOf(e.getClassGroup().getId())))
                .collect(Collectors.toList());
        return ResponseEntity.ok(summaries);
    }
}
