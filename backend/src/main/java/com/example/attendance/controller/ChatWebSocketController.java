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

@Controller
public class ChatWebSocketController {

    private static final Logger log = LoggerFactory.getLogger(ChatWebSocketController.class);

    private final MessageService messageService;

    public ChatWebSocketController(MessageService messageService) {
        this.messageService = messageService;
    }

    /**
     * Client gửi tin nhắn qua WebSocket STOMP tới destination: /app/chat.send
     */
    @MessageMapping("/chat.send")
    public void handleChatMessage(@Payload SendMessageRequest request, Principal principal) {
        if (principal == null) {
            log.warn("Unauthorized WebSocket message attempt");
            return;
        }

        try {
            Long senderId = Long.parseLong(principal.getName());
            messageService.sendMessage(senderId, request);
        } catch (Exception e) {
            log.error("Error processing websocket chat message: {}", e.getMessage());
        }
    }
}
