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

/**
 * Controller quản lý các API liên quan đến thông báo lớp học phần (tạo thông báo, xem danh sách thông báo).
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/announcements")
public class AnnouncementController {

    // Dịch vụ xử lý nghiệp vụ tạo và truy vấn thông báo lớp học
    private final AnnouncementService announcementService;
    // Dịch vụ truy xuất và quản lý thông tin người dùng trong hệ thống
    private final UserService userService;

    /**
     * Khởi tạo AnnouncementController với các dịch vụ phụ thuộc cần thiết thông qua Constructor Injection.
     * Nhận vào đối tượng AnnouncementService và UserService để phục vụ xử lý các yêu cầu HTTP về thông báo.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementController(AnnouncementService announcementService, UserService userService) {
        this.announcementService = announcementService;
        this.userService = userService;
    }

    /**
     * API cho phép Giảng viên hoặc Quản trị viên tạo thông báo mới gửi đến một hoặc nhiều lớp học phần.
     * Nhận dữ liệu yêu cầu tạo thông báo đã kiểm tra hợp lệ từ request body và thông tin xác thực Authentication,
     * truy xuất đối tượng người dùng hiện tại qua UserService, sau đó gọi AnnouncementService để lưu và phát thông báo,
     * cuối cùng trả về thông tin thông báo vừa tạo trong ResponseEntity.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AnnouncementResponse> createAnnouncement(
            @Valid @RequestBody AnnouncementRequest request,
            Authentication authentication) {
        // Đối tượng người dùng (giảng viên hoặc admin) đang đăng nhập thực hiện tạo thông báo
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.createAnnouncement(user, request));
    }

    /**
     * API lấy danh sách toàn bộ các thông báo đã được gửi bởi Giảng viên hoặc Quản trị viên đang đăng nhập.
     * Dựa trên thông tin Authentication của phiên làm việc hiện tại để tìm User tương ứng,
     * gọi AnnouncementService truy vấn các thông báo theo ID người gửi và trả về danh sách kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/lecturer")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<AnnouncementResponse>> getLecturerAnnouncements(Authentication authentication) {
        // Đối tượng người dùng (giảng viên hoặc admin) hiện tại dùng để truy vấn danh sách thông báo đã gửi
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.getAnnouncementsByLecturer(user.getId()));
    }

    /**
     * API cho phép Sinh viên xem danh sách các thông báo thuộc các lớp học phần mà mình đang theo học (có phân trang).
     * Nhận tham số trang (page), kích thước trang (size) và thông tin xác thực Authentication,
     * xác định thông tin sinh viên qua UserService rồi truy vấn danh sách thông báo phân trang từ AnnouncementService.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/student")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<AnnouncementResponse>> getStudentAnnouncements(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication authentication) {
        // Đối tượng sinh viên đang đăng nhập cần lấy danh sách thông báo của các lớp tham gia
        User user = userService.getUserById(authentication.getName());
        return ResponseEntity.ok(announcementService.getAnnouncementsForStudent(user.getId(), page, size));
    }

    /**
     * Phương thức xử lý ngoại lệ cục bộ khi xảy ra lỗi dữ liệu đầu vào không hợp lệ (IllegalArgumentException) trong controller này.
     * Bắt ngoại lệ IllegalArgumentException, trích xuất thông điệp lỗi và đóng gói vào Map trả về với mã HTTP 400 Bad Request.
     * Tác giả: baodang96
     * @author baodang96
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }
}
