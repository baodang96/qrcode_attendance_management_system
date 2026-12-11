package com.example.attendance.controller;

import com.example.attendance.dto.ConversationDTO;
import com.example.attendance.dto.MessageDTO;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.Conversation;
import com.example.attendance.entity.User;
import com.example.attendance.service.MessageService;
import com.example.attendance.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Controller cung cấp các REST API quản lý cuộc hội thoại và trao đổi tin nhắn giữa giảng viên và sinh viên.
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/messages")
public class MessageController {

    // Dịch vụ xử lý nghiệp vụ hội thoại, gửi nhận và đánh dấu đã đọc tin nhắn
    private final MessageService messageService;
    // Dịch vụ tra cứu thông tin tài khoản người dùng từ định danh xác thực
    private final UserService userService;

    /**
     * Khởi tạo MessageController với các dịch vụ MessageService và UserService.
     * Nhận hai đối tượng service qua constructor để phục vụ xử lý các yêu cầu REST liên quan đến nhắn tin.
     * Tác giả: baodang96
     * @author baodang96
     */
    public MessageController(MessageService messageService, UserService userService) {
        this.messageService = messageService;
        this.userService = userService;
    }

    /**
     * Phương thức hỗ trợ kiểm tra trạng thái xác thực và lấy ID số nguyên của người dùng hiện tại.
     * Nếu phiên làm việc chưa xác thực sẽ ném ngoại lệ IllegalArgumentException; ngược lại truy vấn User qua UserService
     * và trả về mã ID của người dùng đó.
     * Tác giả: baodang96
     * @author baodang96
     */
    private Long getUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalArgumentException("Vui lòng đăng nhập để thực hiện");
        }
        // Đối tượng người dùng đang đăng nhập được truy vấn từ hệ thống dựa trên tên xác thực
        User user = userService.getUserById(authentication.getName());
        return user.getId();
    }

    /**
     * Phương thức tiện ích chuyển đổi an toàn một đối tượng bất kỳ sang kiểu số nguyên dài (Long).
     * Hỗ trợ đối tượng kiểu Number hoặc chuỗi ký tự chứa số; trả về null nếu đầu vào là null hoặc không thể ép kiểu.
     * Tác giả: baodang96
     * @author baodang96
     */
    private Long parseLong(Object obj) {
        if (obj == null) return null;
        if (obj instanceof Number) return ((Number) obj).longValue();
        try {
            return Long.parseLong(obj.toString().trim());
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * API lấy danh sách tất cả các cuộc hội thoại của người dùng đang đăng nhập.
     * Xác định userId từ Authentication thông qua hàm getUserId, sau đó gọi MessageService lấy danh sách ConversationDTO.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/conversations")
    public ResponseEntity<List<ConversationDTO>> getConversations(Authentication authentication) {
        // ID của người dùng hiện tại cần lấy danh sách các cuộc hội thoại
        Long userId = getUserId(authentication);
        return ResponseEntity.ok(messageService.getConversationsForUser(userId));
    }

    /**
     * API tìm kiếm cuộc hội thoại sẵn có hoặc khởi tạo cuộc hội thoại mới gắn với một lớp học phần và người nhận cụ thể.
     * Trích xuất userId của người gọi cùng courseId và targetUserId từ payload; nếu thiếu thông tin trả về lỗi 400 Bad Request,
     * ngược lại gọi MessageService để lấy hoặc tạo Conversation rồi trả về conversationId tương ứng.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/conversations")
    public ResponseEntity<Map<String, Object>> getOrCreateConversation(
            @RequestBody Map<String, Object> payload,
            Authentication authentication) {
        // ID của người dùng đang đăng nhập khởi tạo hoặc mở cuộc hội thoại
        Long userId = getUserId(authentication);
        // ID của lớp học phần gắn với ngữ cảnh cuộc hội thoại
        Long courseId = parseLong(payload.get("courseId"));
        // ID của người dùng đối phương mà người dùng hiện tại muốn nhắn tin cùng
        Long targetUserId = parseLong(payload.get("targetUserId"));

        if (courseId == null || targetUserId == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Thiếu thông tin lớp học phần hoặc người nhận"));
        }

        // Đối tượng cuộc hội thoại tìm thấy hoặc vừa được tạo mới trong cơ sở dữ liệu
        Conversation conv = messageService.getOrCreateConversation(courseId, userId, targetUserId);
        return ResponseEntity.ok(Map.of("conversationId", conv.getId()));
    }

    /**
     * API lấy toàn bộ lịch sử tin nhắn bên trong một cuộc hội thoại xác định.
     * Nhận conversationId từ đường dẫn URL và xác định userId từ Authentication để kiểm tra quyền thành viên
     * trước khi trả về danh sách các MessageDTO từ MessageService.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/conversations/{conversationId}")
    public ResponseEntity<List<MessageDTO>> getMessages(
            @PathVariable Long conversationId,
            Authentication authentication) {
        // ID của người dùng đang yêu cầu xem lịch sử tin nhắn của cuộc hội thoại
        Long userId = getUserId(authentication);
        return ResponseEntity.ok(messageService.getMessages(conversationId, userId));
    }

    /**
     * API gửi tin nhắn mới vào cuộc hội thoại thông qua giao thức HTTP REST.
     * Nhận dữ liệu tin nhắn đã kiểm tra hợp lệ từ SendMessageRequest và xác định senderId từ Authentication,
     * gọi MessageService lưu và phát tin nhắn rồi trả về đối tượng MessageDTO vừa tạo.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping("/send")
    public ResponseEntity<MessageDTO> sendMessage(
            @Valid @RequestBody SendMessageRequest request,
            Authentication authentication) {
        // ID của người gửi tin nhắn được xác định từ phiên đăng nhập hiện tại
        Long senderId = getUserId(authentication);
        return ResponseEntity.ok(messageService.sendMessage(senderId, request));
    }

    /**
     * API gửi tin nhắn kèm tối đa 5 tệp đính kèm (Ảnh JPG/PNG/WebP <= 5MB, PDF <= 10MB) lưu trữ trên AWS S3.
     */
    @PostMapping(value = "/send-with-attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MessageDTO> sendMessageWithAttachments(
            @RequestParam(value = "conversationId", required = false) Long conversationId,
            @RequestParam(value = "courseId", required = false) Long courseId,
            @RequestParam(value = "recipientId", required = false) Long recipientId,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam("files") List<MultipartFile> files,
            Authentication authentication) {
        Long senderId = getUserId(authentication);
        return ResponseEntity.ok(
                messageService.sendMessageWithAttachments(senderId, conversationId, courseId, recipientId, content, files)
        );
    }

    /**
     * API làm mới cặp Presigned GET URL (viewUrl & downloadUrl) cho một tệp đính kèm khi URL cũ hết hạn.
     */
    @GetMapping("/attachments/{attachmentId}/urls")
    public ResponseEntity<Map<String, Object>> refreshAttachmentUrls(
            @PathVariable Long attachmentId,
            Authentication authentication) {
        Long userId = getUserId(authentication);
        return ResponseEntity.ok(messageService.refreshAttachmentUrls(attachmentId, userId));
    }

    /**
     * API đánh dấu tất cả các tin nhắn chưa đọc từ đối phương trong một cuộc hội thoại thành trạng thái đã đọc.
     * Nhận conversationId từ đường dẫn và userId từ Authentication, gọi MessageService cập nhật trạng thái đọc
     * và trả về thông điệp xác nhận hoàn tất.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/conversations/{conversationId}/read")
    public ResponseEntity<Map<String, String>> markAsRead(
            @PathVariable Long conversationId,
            Authentication authentication) {
        // ID của người dùng đang thực hiện đánh dấu đã đọc tin nhắn trong hội thoại
        Long userId = getUserId(authentication);
        messageService.markMessagesAsRead(conversationId, userId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu đã đọc"));
    }

    /**
     * Phương thức xử lý ngoại lệ cục bộ cho các lỗi tham số không hợp lệ (IllegalArgumentException) phát sinh trong MessageController.
     * Chuyển đổi thông báo lỗi trong ngoại lệ thành phản hồi JSON với mã trạng thái HTTP 400 Bad Request.
     * Tác giả: baodang96
     * @author baodang96
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleIllegalState(IllegalStateException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(Map.of("message", "Dung lượng tệp vượt quá giới hạn cho phép (Ảnh tối đa 5 MB, PDF tối đa 10 MB, tối đa 5 tệp/tin nhắn)"));
    }
}
