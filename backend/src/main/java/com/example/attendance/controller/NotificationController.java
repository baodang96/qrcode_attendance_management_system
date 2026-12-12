package com.example.attendance.controller;

import com.example.attendance.dto.NotificationResponse;
import com.example.attendance.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Controller cung cấp các API quản lý hộp thư thông báo cá nhân của người dùng (xem danh sách, đếm chưa đọc, đánh dấu đã đọc và xóa).
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    // Dịch vụ xử lý truy vấn, cập nhật trạng thái đọc và xóa thông báo người dùng
    private final NotificationService notificationService;

    /**
     * Khởi tạo NotificationController với dịch vụ NotificationService được tiêm qua constructor.
     * Nhận đối tượng NotificationService để phục vụ toàn bộ các thao tác thông báo của người dùng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    /**
     * API lấy danh sách thông báo của người dùng đang đăng nhập có hỗ trợ phân trang.
     * Nhận chỉ số trang (page), số lượng phần tử mỗi trang (size) và Authentication,
     * chuyển đổi định danh người dùng sang kiểu Long rồi gọi NotificationService trả về danh sách NotificationResponse.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication authentication) {
        // ID của người dùng đang đăng nhập cần lấy danh sách thông báo
        Long userId = Long.parseLong(authentication.getName());
        return ResponseEntity.ok(notificationService.getUserNotifications(userId, page, size));
    }

    /**
     * API lấy tổng số lượng thông báo chưa đọc của người dùng hiện tại.
     * Trích xuất userId từ Authentication, gọi NotificationService đếm số bản ghi chưa đọc
     * và trả về kết quả trong Map với khóa unreadCount.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(Authentication authentication) {
        // ID của người dùng hiện tại cần kiểm tra số lượng thông báo chưa đọc
        Long userId = Long.parseLong(authentication.getName());
        // Số lượng thông báo chưa đọc của người dùng được truy vấn từ cơ sở dữ liệu
        long count = notificationService.getUnreadCount(userId);
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    /**
     * API đánh dấu một thông báo cụ thể theo ID là đã đọc đối với người dùng hiện tại.
     * Nhận mã thông báo (id) từ đường dẫn URL và userId từ Authentication, gọi NotificationService cập nhật trạng thái
     * và trả về thông điệp xác nhận thành công.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/{id}/read")
    public ResponseEntity<Map<String, String>> markAsRead(
            @PathVariable Long id,
            Authentication authentication) {
        // ID của người dùng sở hữu thông báo cần đánh dấu đã đọc
        Long userId = Long.parseLong(authentication.getName());
        notificationService.markAsRead(id, userId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu đã đọc"));
    }

    /**
     * API đánh dấu toàn bộ thông báo chưa đọc của người dùng hiện tại sang trạng thái đã đọc.
     * Trích xuất userId từ Authentication, gọi NotificationService cập nhật hàng loạt và trả về thông báo hoàn tất.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/read-all")
    public ResponseEntity<Map<String, String>> markAllAsRead(Authentication authentication) {
        // ID của người dùng đang yêu cầu đánh dấu đã đọc tất cả thông báo
        Long userId = Long.parseLong(authentication.getName());
        notificationService.markAllAsRead(userId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu tất cả đã đọc"));
    }

    /**
     * API xóa một thông báo cụ thể khỏi danh sách thông báo của người dùng hiện tại.
     * Nhận ID thông báo trên đường dẫn và xác định userId từ Authentication để đảm bảo chỉ chủ sở hữu mới được xóa,
     * sau đó gọi NotificationService thực hiện xóa và trả về thông điệp kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteNotification(
            @PathVariable Long id,
            Authentication authentication) {
        // ID của người dùng đang thực hiện yêu cầu xóa thông báo cá nhân
        Long userId = Long.parseLong(authentication.getName());
        notificationService.deleteNotification(id, userId);
        return ResponseEntity.ok(Map.of("message", "Đã xóa thông báo thành công"));
    }

    /**
     * API kiểm tra gửi thông báo đẩy thật (FCM/Expo) tới các thiết bị đã đăng ký của người dùng hiện tại.
     */
    @PostMapping("/test-push")
    public ResponseEntity<Map<String, Object>> sendTestPush(Authentication authentication) {
        Long userId = Long.parseLong(authentication.getName());
        return ResponseEntity.ok(notificationService.sendTestPushToUser(userId));
    }
}
