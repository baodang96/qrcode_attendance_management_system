package com.example.attendance.controller;

import com.example.attendance.dto.ReportResponse;
import com.example.attendance.service.ReportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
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

    @GetMapping("/export/{classGroupId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<byte[]> exportClassGroupReport(@PathVariable String classGroupId) {
        ReportResponse report = reportService.getReportForClassGroup(classGroupId);

        StringBuilder sb = new StringBuilder();
        sb.append("\uFEFFTHỐNG KÊ BÁO CÁO ĐIỂM DANH LỚP HỌC PHẦN IUH\n");
        sb.append("Tên Lớp:,").append(report.getClassGroupName()).append("\n");
        sb.append("Mã Môn Học:,").append(report.getCourseCode()).append("\n");
        sb.append("Tên Môn Học:,").append(report.getCourseName()).append("\n");
        sb.append("Tổng Số Sinh Viên:,").append(report.getTotalEnrolled()).append("\n");
        sb.append("Tỷ Lệ Chuyên Cần TBC:,").append(report.getAverageAttendancePercent()).append("%\n");
        sb.append("Số SV Nguy Cơ Cấm Thi:,").append(report.getWarningStudentCount()).append("\n\n");

        sb.append("CHI TIẾT CÁC BUỔI ĐIỂM DANH\n");
        sb.append("Buổi #,Thời Gian Bắt Đầu,Số SV Có Mặt,Sĩ Số,Tỷ Lệ (%),Trạng Thái\n");

        for (int i = 0; i < report.getSessions().size(); i++) {
            var s = report.getSessions().get(i);
            sb.append("Buổi ").append(i + 1).append(",")
              .append(s.getStartedAt()).append(",")
              .append(s.getAttendedCount()).append(",")
              .append(s.getEnrolledCount()).append(",")
              .append(s.getAttendancePercent()).append("%,")
              .append(s.getAttendancePercent() >= 80 ? "ĐẠT ĐẦY ĐỦ" : "CÓ VẮNG MẶT").append("\n");
        }

        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        String filename = "Bao_Cao_Chuyen_Can_" + report.getCourseCode() + "_" + report.getClassGroupName() + ".csv";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }
}

