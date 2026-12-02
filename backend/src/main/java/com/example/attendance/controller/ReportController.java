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

/**
 * Controller cung cấp các API tổng hợp báo cáo điểm danh chuyên cần và xuất tệp báo cáo định dạng CSV.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {

    // Dịch vụ tổng hợp dữ liệu thống kê và báo cáo chuyên cần cho các lớp học phần
    private final ReportService reportService;

    /**
     * Khởi tạo ReportController với dịch vụ báo cáo ReportService được tiêm qua constructor.
     * Nhận đối tượng ReportService để xử lý truy xuất số liệu thống kê điểm danh.
     * Tác giả: baodang96
     * @author baodang96
     */
    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    /**
     * API lấy danh sách báo cáo tổng hợp điểm danh của các lớp học phần dành cho Giảng viên và Quản trị viên.
     * Kiểm tra quyền từ Authentication: nếu là ROLE_ADMIN thì trả về báo cáo của toàn bộ lớp trong hệ thống,
     * nếu là Giảng viên thì chỉ trả về báo cáo của các lớp học phần do giảng viên đó phụ trách.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/attendance")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<ReportResponse>> getAttendanceReports(Authentication authentication) {
        // Cờ kiểm tra xem người dùng đang đăng nhập có quyền Quản trị viên (ROLE_ADMIN) hay không
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) {
            return ResponseEntity.ok(reportService.getAllReports());
        }
        // Mã định danh của giảng viên đang đăng nhập để lọc danh sách báo cáo theo lớp phụ trách
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(reportService.getReportsForLecturer(lecturerId));
    }

    /**
     * API lấy dữ liệu báo cáo chuyên cần chi tiết của một nhóm lớp học phần cụ thể.
     * Nhận classGroupId từ đường dẫn URL, gọi ReportService tổng hợp thông tin lớp và các buổi điểm danh rồi trả về ReportResponse.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/attendance/{classGroupId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ReportResponse> getClassGroupReport(@PathVariable String classGroupId) {
        return ResponseEntity.ok(reportService.getReportForClassGroup(classGroupId));
    }

    /**
     * API xuất báo cáo thống kê điểm danh của một lớp học phần ra tệp CSV (hỗ trợ hiển thị tiếng Việt UTF-8 có BOM).
     * Truy xuất dữ liệu ReportResponse theo classGroupId, xây dựng nội dung CSV gồm phần thông tin chung của lớp
     * và bảng chi tiết từng buổi điểm danh, chuyển thành mảng byte UTF-8 và đính kèm header tải tệp về trình duyệt.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/export/{classGroupId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<byte[]> exportClassGroupReport(@PathVariable String classGroupId) {
        // Dữ liệu báo cáo chuyên cần chi tiết của lớp học phần cần xuất ra tệp CSV
        ReportResponse report = reportService.getReportForClassGroup(classGroupId);

        // Bộ đệm chuỗi dùng để ghép nối nội dung văn bản định dạng CSV (có ký tự BOM đầu file)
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

        // Biến chạy i dùng để duyệt tuần tự qua danh sách các buổi điểm danh của lớp học phần
        for (int i = 0; i < report.getSessions().size(); i++) {
            // Thông tin thống kê của buổi điểm danh thứ i trong danh sách các phiên học
            var s = report.getSessions().get(i);
            sb.append("Buổi ").append(i + 1).append(",")
              .append(s.getStartedAt()).append(",")
              .append(s.getAttendedCount()).append(",")
              .append(s.getEnrolledCount()).append(",")
              .append(s.getAttendancePercent()).append("%,")
              .append(s.getAttendancePercent() >= 80 ? "ĐẠT ĐẦY ĐỦ" : "CÓ VẮNG MẶT").append("\n");
        }

        // Mảng byte dữ liệu nội dung tệp CSV được mã hóa theo chuẩn UTF-8 để trả về cho client
        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        // Tên tệp CSV tải về được ghép tự động từ mã môn học và tên nhóm lớp học phần
        String filename = "Bao_Cao_Chuyen_Can_" + report.getCourseCode() + "_" + report.getClassGroupName() + ".csv";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(bytes);
    }
}

