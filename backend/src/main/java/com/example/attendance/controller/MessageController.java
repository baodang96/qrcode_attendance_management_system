package com.example.attendance.controller;

import com.example.attendance.dto.ConversationDTO;
import com.example.attendance.dto.MessageDTO;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.Conversation;
import com.example.attendance.entity.User;
import com.example.attendance.service.MessageService;
import com.example.attendance.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private final MessageService messageService;
    private final UserService userService;

    public MessageController(MessageService messageService, UserService userService) {
        this.messageService = messageService;
        this.userService = userService;
    }

    private Long getUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalArgumentException("Vui lòng đăng nhập để thực hiện");
        }
        User user = userService.getUserById(authentication.getName());
        return user.getId();
    }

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
     * Lấy danh sách các cuộc hội thoại của user hiện tại
     */
    @GetMapping("/conversations")
    public ResponseEntity<List<ConversationDTO>> getConversations(Authentication authentication) {
        Long userId = getUserId(authentication);
        return ResponseEntity.ok(messageService.getConversationsForUser(userId));
    }

    /**
     * Tìm hoặc khởi tạo cuộc hội thoại cho một môn học cụ thể
     */
    @PostMapping("/conversations")
    public ResponseEntity<Map<String, Object>> getOrCreateConversation(
            @RequestBody Map<String, Object> payload,
            Authentication authentication) {
        Long userId = getUserId(authentication);
        Long courseId = parseLong(payload.get("courseId"));
        Long targetUserId = parseLong(payload.get("targetUserId"));

        if (courseId == null || targetUserId == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Thiếu thông tin lớp học phần hoặc người nhận"));
        }

        Conversation conv = messageService.getOrCreateConversation(courseId, userId, targetUserId);
        return ResponseEntity.ok(Map.of("conversationId", conv.getId()));
    }

    /**
     * Lấy lịch sử tin nhắn trong một cuộc hội thoại
     */
    @GetMapping("/conversations/{conversationId}")
    public ResponseEntity<List<MessageDTO>> getMessages(
            @PathVariable Long conversationId,
            Authentication authentication) {
        Long userId = getUserId(authentication);
        return ResponseEntity.ok(messageService.getMessages(conversationId, userId));
    }

    /**
     * Gửi tin nhắn qua REST API
     */
    @PostMapping("/send")
    public ResponseEntity<MessageDTO> sendMessage(
            @Valid @RequestBody SendMessageRequest request,
            Authentication authentication) {
        Long senderId = getUserId(authentication);
        return ResponseEntity.ok(messageService.sendMessage(senderId, request));
    }

    /**
     * Đánh dấu đã đọc các tin nhắn trong hội thoại
     */
    @PutMapping("/conversations/{conversationId}/read")
    public ResponseEntity<Map<String, String>> markAsRead(
            @PathVariable Long conversationId,
            Authentication authentication) {
        Long userId = getUserId(authentication);
        messageService.markMessagesAsRead(conversationId, userId);
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu đã đọc"));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }
}
