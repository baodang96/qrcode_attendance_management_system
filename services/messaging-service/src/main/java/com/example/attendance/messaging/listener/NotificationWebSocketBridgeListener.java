package com.example.attendance.messaging.listener;

import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationCreatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Consumes NotificationCreatedEvent from notification-service via RabbitMQ
 * and pushes real-time bell updates over messaging-service's STOMP WebSocket endpoint (/ws).
 */
@Component
public class NotificationWebSocketBridgeListener {

    private static final Logger log = LoggerFactory.getLogger(NotificationWebSocketBridgeListener.class);

    private final SimpMessagingTemplate messagingTemplate;

    public NotificationWebSocketBridgeListener(@Autowired(required = false) SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    @RabbitListener(queues = MessagingConstants.QUEUE_CORE_WS_NOTIFICATION)
    public void onNotificationCreated(NotificationCreatedEvent event) {
        if (messagingTemplate == null || event == null || event.userId() == null) {
            return;
        }
        try {
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", event.notificationId());
            dto.put("type", event.type());
            dto.put("title", event.title());
            dto.put("body", event.body());
            dto.put("dataJson", event.dataJson());
            dto.put("isRead", event.read());
            dto.put("createdAt", event.createdAt());

            messagingTemplate.convertAndSendToUser(event.userId(), "/queue/notifications", dto);
            log.debug("Pushed NotificationCreatedEvent {} to WebSocket user {}", event.notificationId(), event.userId());
        } catch (Exception ex) {
            log.warn("Failed to push WebSocket bell notification for user {}: {}", event.userId(), ex.getMessage());
        }
    }
}
