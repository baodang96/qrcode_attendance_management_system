package com.example.attendance.messaging.controller;

import com.example.attendance.messaging.dto.SendMessageRequest;
import com.example.attendance.messaging.service.MessageService;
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

    @MessageMapping("/chat.send")
    public void handleChatMessage(@Payload SendMessageRequest request, Principal principal) {
        if (principal == null) {
            log.warn("Unauthorized WebSocket chat attempt");
            return;
        }
        try {
            Long senderId = Long.parseLong(principal.getName());
            messageService.sendMessage(senderId, request);
        } catch (Exception ex) {
            log.error("Error processing WebSocket chat message: {}", ex.getMessage());
        }
    }
}
