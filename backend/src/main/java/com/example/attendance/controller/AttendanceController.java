package com.example.attendance.controller;

import com.example.attendance.dto.AttendanceRequest;
import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.service.AttendanceService;
import com.example.attendance.dto.UpdateAttendanceRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controller cung cấp các API phục vụ nghiệp vụ điểm danh bằng mã QR, tra cứu và cập nhật bản ghi điểm danh.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api")
public class AttendanceController {

    // Dịch vụ xử lý logic nghiệp vụ ghi nhận, truy vấn và cập nhật dữ liệu điểm danh
    private final AttendanceService attendanceService;

    /**
     * Khởi tạo AttendanceController và tiêm phụ thuộc AttendanceService.
     * Nhận đối tượng AttendanceService để xử lý toàn bộ các thao tác điểm danh từ tầng giao tiếp REST.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    /**
     * API dành cho Sinh viên gửi yêu cầu điểm danh thông qua việc quét mã QR.
     * Nhận thông tin mã QR token, tọa độ GPS (latitude, longitude), mã thiết bị (deviceId) từ AttendanceRequest
     * cùng định danh sinh viên từ Authentication; gọi AttendanceService để kiểm tra tính hợp lệ và lưu kết quả điểm danh,
     * sau đó trả về đối tượng AttendanceResponse chứa trạng thái điểm danh.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/attendance")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<AttendanceResponse> submitAttendance(
            @Valid @RequestBody AttendanceRequest request,
            Authentication authentication) {
        // Định danh tài khoản của sinh viên đang đăng nhập thực hiện quét mã QR điểm danh
        String studentId = authentication.getName();
        // Kết quả phản hồi sau khi hệ thống xác thực mã QR, vị trí, thiết bị và ghi nhận điểm danh
        AttendanceResponse response = attendanceService.recordAttendance(
                request.getQrToken(), studentId, request.getLatitude(), request.getLongitude(), request.getDeviceId()
        );
        return ResponseEntity.ok(response);
    }

    /**
     * API lấy danh sách toàn bộ bản ghi điểm danh của một phiên học cụ thể (dành cho Giảng viên và Quản trị viên).
     * Nhận mã phiên điểm danh (sessionId) trên đường dẫn URL, truy vấn danh sách kết quả điểm danh qua AttendanceService
     * và trả về danh sách AttendanceResponse.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/sessions/{sessionId}/attendance")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<AttendanceResponse>> getSessionAttendance(
            @PathVariable String sessionId) {
        return ResponseEntity.ok(attendanceService.getAttendanceForSession(sessionId));
    }

    /**
     * API cập nhật thủ công trạng thái xác minh điểm danh và ghi chú cho một sinh viên trong một phiên học cụ thể.
     * Dành cho Giảng viên và Quản trị viên: nhận sessionId, studentId từ đường dẫn và dữ liệu cập nhật từ UpdateAttendanceRequest,
     * gọi AttendanceService để cập nhật bản ghi trong cơ sở dữ liệu rồi trả về bản ghi sau khi chỉnh sửa.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/sessions/{sessionId}/attendance/{studentId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AttendanceResponse> updateAttendance(
            @PathVariable String sessionId,
            @PathVariable String studentId,
            @RequestBody UpdateAttendanceRequest request) {
        return ResponseEntity.ok(attendanceService.updateAttendanceRecord(
                sessionId, studentId, request.getVerificationStatus(), request.getNote()));
    }

    /**
     * API lấy toàn bộ lịch sử điểm danh của chính sinh viên đang đăng nhập.
     * Trích xuất mã định danh sinh viên từ đối tượng Authentication, gọi AttendanceService truy vấn lịch sử điểm danh
     * và trả về danh sách các bản ghi AttendanceResponse tương ứng.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/attendance/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<AttendanceResponse>> getMyAttendance(Authentication authentication) {
        // Mã định danh của sinh viên đang đăng nhập cần tra cứu lịch sử điểm danh cá nhân
        String studentId = authentication.getName();
        return ResponseEntity.ok(attendanceService.getAttendanceForStudent(studentId));
    }
}
