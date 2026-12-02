package com.example.attendance.controller;

import com.example.attendance.dto.MessageDTO;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.service.MessageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

import java.security.Principal;

/**
 * Controller xử lý việc nhận và chuyển tiếp tin nhắn trò chuyện thời gian thực qua giao thức WebSocket STOMP.
 * Tác giả: baodang96
 * @author baodang96
 */
@Controller
public class ChatWebSocketController {

    // Bộ ghi log phục vụ theo dõi cảnh báo bảo mật và lỗi khi xử lý tin nhắn WebSocket
    private static final Logger log = LoggerFactory.getLogger(ChatWebSocketController.class);

    // Dịch vụ xử lý lưu trữ tin nhắn và đẩy dữ liệu tin nhắn tới người nhận qua kênh WebSocket
    private final MessageService messageService;

    /**
     * Khởi tạo ChatWebSocketController và tiêm phụ thuộc MessageService.
     * Nhận đối tượng MessageService để thực hiện nghiệp vụ gửi tin nhắn khi có gói tin STOMP gửi lên.
     * Tác giả: baodang96
     * @author baodang96
     */
    public ChatWebSocketController(MessageService messageService) {
        this.messageService = messageService;
    }

    /**
     * Phương thức lắng nghe và xử lý gói tin nhắn từ client gửi qua WebSocket STOMP tới đích /app/chat.send.
     * Kiểm tra thông tin định danh Principal của kết nối WebSocket (nếu chưa xác thực thì ghi cảnh báo và bỏ qua),
     * sau đó chuyển đổi tên Principal sang ID người gửi kiểu Long và gọi MessageService để lưu cũng như phát tin nhắn;
     * mọi ngoại lệ phát sinh trong quá trình xử lý đều được bắt lại và ghi vào log lỗi.
     * Tác giả: baodang96
     * @author baodang96
     */
    @MessageMapping("/chat.send")
    public void handleChatMessage(@Payload SendMessageRequest request, Principal principal) {
        if (principal == null) {
            log.warn("Unauthorized WebSocket message attempt");
            return;
        }

        try {
            // ID của người dùng gửi tin nhắn được trích xuất từ thông tin xác thực Principal trên phiên WebSocket
            Long senderId = Long.parseLong(principal.getName());
            messageService.sendMessage(senderId, request);
        } catch (Exception e) {
            log.error("Error processing websocket chat message: {}", e.getMessage());
        }
    }
}
