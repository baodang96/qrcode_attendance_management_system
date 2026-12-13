package com.example.attendance.messaging.controller;

import com.example.attendance.messaging.dto.ConversationDTO;
import com.example.attendance.messaging.dto.MessageDTO;
import com.example.attendance.messaging.dto.SendMessageRequest;
import com.example.attendance.messaging.entity.Conversation;
import com.example.attendance.messaging.service.MessageService;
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

@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    private Long getUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalArgumentException("Vui lòng đăng nhập để thực hiện");
        }
        return Long.parseLong(authentication.getName());
    }

    private Long parseLong(Object obj) {
        if (obj == null) return null;
        if (obj instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(obj.toString().trim());
        } catch (Exception e) {
            return null;
        }
    }

    @GetMapping("/conversations")
    public ResponseEntity<List<ConversationDTO>> getConversations(Authentication authentication) {
        return ResponseEntity.ok(messageService.getConversationsForUser(getUserId(authentication)));
    }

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

    @GetMapping("/conversations/{conversationId}")
    public ResponseEntity<List<MessageDTO>> getMessages(
            @PathVariable Long conversationId,
            Authentication authentication) {
        return ResponseEntity.ok(messageService.getMessages(conversationId, getUserId(authentication)));
    }

    @PostMapping("/send")
    public ResponseEntity<MessageDTO> sendMessage(
            @Valid @RequestBody SendMessageRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(messageService.sendMessage(getUserId(authentication), request));
    }

    @PostMapping(value = "/send-with-attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MessageDTO> sendMessageWithAttachments(
            @RequestParam(value = "conversationId", required = false) Long conversationId,
            @RequestParam(value = "courseId", required = false) Long courseId,
            @RequestParam(value = "recipientId", required = false) Long recipientId,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam("files") List<MultipartFile> files,
            Authentication authentication) {
        return ResponseEntity.ok(messageService.sendMessageWithAttachments(
                getUserId(authentication), conversationId, courseId, recipientId, content, files));
    }

    @GetMapping("/attachments/{attachmentId}/urls")
    public ResponseEntity<Map<String, Object>> refreshAttachmentUrls(
            @PathVariable Long attachmentId,
            Authentication authentication) {
        return ResponseEntity.ok(messageService.refreshAttachmentUrls(attachmentId, getUserId(authentication)));
    }

    @PutMapping("/conversations/{conversationId}/read")
    public ResponseEntity<Map<String, String>> markAsRead(
            @PathVariable Long conversationId,
            Authentication authentication) {
        messageService.markMessagesAsRead(conversationId, getUserId(authentication));
        return ResponseEntity.ok(Map.of("message", "Đã đánh dấu đã đọc"));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleIllegalState(IllegalStateException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(Map.of("message", "Dung lượng tệp vượt quá giới hạn cho phép (Ảnh tối đa 5 MB, PDF tối đa 10 MB, tối đa 5 tệp/tin nhắn)"));
    }
}
