package com.example.attendance.controller;

import com.example.attendance.dto.ReportResponse;
import com.example.attendance.service.ReportService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/attendance")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<ReportResponse>> getAttendanceReports(Authentication authentication) {
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) {
            return ResponseEntity.ok(reportService.getAllReports());
        }
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(reportService.getReportsForLecturer(lecturerId));
    }

    @GetMapping("/attendance/{classGroupId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ReportResponse> getClassGroupReport(@PathVariable String classGroupId) {
        return ResponseEntity.ok(reportService.getReportForClassGroup(classGroupId));
    }
}
