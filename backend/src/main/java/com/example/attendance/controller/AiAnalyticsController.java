package com.example.attendance.controller;

import com.example.attendance.dto.AiAnalyticsDtos.*;
import com.example.attendance.service.AiAnalyticsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST Controller exposing custom-trained AI Analytics endpoints:
 * - Early Exam-Ban Risk Prediction (course-level & student-level)
 * - Attendance Fraud / Anomaly Detection (session-level)
 * - Model Evaluation & Reliability Metrics
 */
@RestController
@RequestMapping("/api/ai-analytics")
public class AiAnalyticsController {

    private final AiAnalyticsService aiAnalyticsService;

    public AiAnalyticsController(AiAnalyticsService aiAnalyticsService) {
        this.aiAnalyticsService = aiAnalyticsService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        boolean healthy = aiAnalyticsService.isAiServiceHealthy();
        return ResponseEntity.ok(Map.of("aiServiceAvailable", healthy));
    }

    @GetMapping("/courses/{courseId}/risk-predictions")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<CourseRiskReportDto> getCourseRiskPredictions(@PathVariable Long courseId) {
        return ResponseEntity.ok(aiAnalyticsService.getCourseRiskPredictions(courseId));
    }

    @GetMapping("/my-risk")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<StudentMyRiskItemDto>> getMyRiskPredictions(Authentication authentication) {
        return ResponseEntity.ok(aiAnalyticsService.getMyRiskPredictions(authentication.getName()));
    }

    @GetMapping("/sessions/{sessionId}/fraud-analysis")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<SessionFraudReportDto> analyzeSessionFraud(@PathVariable Long sessionId) {
        return ResponseEntity.ok(aiAnalyticsService.analyzeSessionFraud(sessionId));
    }

    @GetMapping("/models/metrics")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<Map<String, Object>> getModelMetrics() {
        return ResponseEntity.ok(aiAnalyticsService.getModelsMetrics());
    }
}
