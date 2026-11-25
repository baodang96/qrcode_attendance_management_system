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

/**
 * Controller quản lý các API cấu hình thang điểm chuyên cần, tính toán, điều chỉnh và thống kê điểm chuyên cần theo lớp học phần.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api")
public class AttendanceScoreController {

    // Dịch vụ xử lý cấu hình, tính điểm, điều chỉnh và thống kê điểm chuyên cần
    private final AttendanceScoreService scoreService;
    // Repository truy vấn thông tin đăng ký lớp học phần của sinh viên
    private final StudentEnrollmentRepository enrollmentRepository;

    /**
     * Khởi tạo AttendanceScoreController với dịch vụ tính điểm chuyên cần và repository đăng ký lớp học.
     * Nhận vào AttendanceScoreService và StudentEnrollmentRepository để phục vụ các API tra cứu và quản lý điểm chuyên cần.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceScoreController(AttendanceScoreService scoreService,
                                     StudentEnrollmentRepository enrollmentRepository) {
        this.scoreService = scoreService;
        this.enrollmentRepository = enrollmentRepository;
    }

    /**
     * API lấy thông tin cấu hình tính điểm chuyên cần của một nhóm lớp học phần cụ thể.
     * Cho phép Giảng viên, Quản trị viên và Sinh viên truyền vào classGroupId để nhận về ScoreConfigResponse tương ứng.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/classes/{classGroupId}/score-config")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN', 'STUDENT')")
    public ResponseEntity<ScoreConfigResponse> getScoreConfig(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getConfig(classGroupId));
    }

    /**
     * API tạo mới hoặc cập nhật cấu hình quy tắc tính điểm chuyên cần cho một lớp học phần.
     * Dành cho Giảng viên và Quản trị viên: nhận classGroupId và dữ liệu ScoreConfigRequest hợp lệ,
     * lưu cấu hình qua AttendanceScoreService và trả về thông tin cấu hình sau khi lưu.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/classes/{classGroupId}/score-config")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ScoreConfigResponse> saveScoreConfig(
            @PathVariable String classGroupId,
            @Valid @RequestBody ScoreConfigRequest request) {
        return ResponseEntity.ok(scoreService.saveOrUpdateConfig(classGroupId, request));
    }

    /**
     * API lấy bảng tổng hợp điểm chuyên cần của toàn bộ sinh viên trong một lớp học phần.
     * Dành cho Giảng viên và Quản trị viên: nhận classGroupId trên đường dẫn và trả về danh sách StudentScoreSummary.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/classes/{classGroupId}/scores")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<StudentScoreSummary>> getClassScores(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getScoresForClassGroup(classGroupId));
    }

    /**
     * API kích hoạt việc tính toán lại điểm chuyên cần cho tất cả sinh viên thuộc một lớp học phần.
     * Nhận classGroupId, gọi AttendanceScoreService thực hiện tính điểm dựa trên dữ liệu điểm danh và cấu hình hiện hành,
     * sau đó trả về phản hồi HTTP 200 OK rỗng khi hoàn tất.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/classes/{classGroupId}/scores/calculate")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<Void> calculateClassScores(@PathVariable String classGroupId) {
        scoreService.calculateScoresForClassGroup(classGroupId);
        return ResponseEntity.ok().build();
    }

    /**
     * API cho phép Giảng viên hoặc Quản trị viên điều chỉnh điểm chuyên cần của một sinh viên trong một phiên học cụ thể.
     * Nhận sessionId, studentId, nội dung điều chỉnh AdjustScoreRequest và thông tin người thực hiện từ Authentication,
     * gọi AttendanceScoreService lưu thay đổi điểm và trả về AttendanceScoreResponse đã cập nhật.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/sessions/{sessionId}/scores/{studentId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AttendanceScoreResponse> adjustStudentScore(
            @PathVariable String sessionId,
            @PathVariable String studentId,
            @Valid @RequestBody AdjustScoreRequest request,
            Authentication authentication) {
        // Mã định danh của giảng viên hoặc quản trị viên đang thực hiện thao tác điều chỉnh điểm
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(scoreService.adjustScore(sessionId, studentId, request, lecturerId));
    }

    /**
     * API lấy dữ liệu thống kê tổng quan điểm chuyên cần của một lớp học phần (điểm trung bình, phân bố điểm, cảnh báo).
     * Dành cho Giảng viên và Quản trị viên: nhận classGroupId và trả về đối tượng ClassScoreStatistics từ AttendanceScoreService.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/classes/{classGroupId}/scores/statistics")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<ClassScoreStatistics> getClassStatistics(@PathVariable String classGroupId) {
        return ResponseEntity.ok(scoreService.getClassStatistics(classGroupId));
    }

    /**
     * API dành cho Sinh viên xem chi tiết tổng kết điểm chuyên cần của bản thân trong một lớp học phần cụ thể.
     * Trích xuất mã sinh viên từ Authentication kết hợp với classGroupId từ URL để truy vấn StudentScoreSummary.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/scores/my/{classGroupId}")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<StudentScoreSummary> getMyScoreInClass(
            @PathVariable String classGroupId,
            Authentication authentication) {
        // Mã định danh của sinh viên đang đăng nhập cần xem điểm chuyên cần trong lớp
        String studentId = authentication.getName();
        return ResponseEntity.ok(scoreService.getScoresForStudentInClass(studentId, classGroupId));
    }

    /**
     * API dành cho Sinh viên lấy danh sách tổng kết điểm chuyên cần của bản thân trên tất cả các lớp học phần đã đăng ký.
     * Chuyển đổi mã định danh sinh viên từ Authentication sang kiểu Long, truy vấn danh sách đăng ký lớp từ StudentEnrollmentRepository,
     * sau đó duyệt qua từng lớp để tổng hợp StudentScoreSummary từ AttendanceScoreService và trả về danh sách kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/scores/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<StudentScoreSummary>> getMyAllScores(Authentication authentication) {
        // Chuỗi định danh tài khoản của sinh viên lấy từ phiên xác thực hiện tại
        String studentId = authentication.getName();
        // ID sinh viên dạng số nguyên dài (Long) dùng để truy vấn cơ sở dữ liệu đăng ký học phần
        Long sid = null;
        try {
            sid = Long.parseLong(studentId);
        } catch (Exception ignored) {}
        // Danh sách các bản ghi đăng ký lớp học phần của sinh viên hiện tại
        List<StudentEnrollment> enrollments = (sid != null)
                ? enrollmentRepository.findByStudentId(sid)
                : List.of();
        // Danh sách kết quả tổng hợp điểm chuyên cần của sinh viên ứng với từng lớp đã đăng ký
        List<StudentScoreSummary> summaries = enrollments.stream()
                .map(e -> scoreService.getScoresForStudentInClass(studentId, String.valueOf(e.getClassGroup().getId())))
                .collect(Collectors.toList());
        return ResponseEntity.ok(summaries);
    }
}
