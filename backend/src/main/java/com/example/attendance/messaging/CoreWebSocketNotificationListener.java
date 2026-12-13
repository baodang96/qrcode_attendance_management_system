package com.example.attendance.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Bridges NotificationCreatedEvent from notification-service back to connected STOMP WebSocket clients
 * while WebSocket remains hosted in Core Backend during Wave 1.
 */
@Component
@ConditionalOnProperty(name = "app.microservices.notification-mq.enabled", havingValue = "true")
public class CoreWebSocketNotificationListener {

    private static final Logger log = LoggerFactory.getLogger(CoreWebSocketNotificationListener.class);

    private final SimpMessagingTemplate messagingTemplate;

    public CoreWebSocketNotificationListener(@Autowired(required = false) SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    @RabbitListener(queues = CoreRabbitConfig.QUEUE_CORE_WS_NOTIFICATION)
    public void onNotificationCreated(NotificationCreatedPayload event) {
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
            log.debug("Forwarded NotificationCreatedEvent {} to WebSocket user {}", event.notificationId(), event.userId());
        } catch (Exception ex) {
            log.warn("Failed to push WebSocket notification for user {}: {}", event.userId(), ex.getMessage());
        }
    }

    public record NotificationCreatedPayload(
            String eventId,
            String notificationId,
            String userId,
            String type,
            String title,
            String body,
            String dataJson,
            boolean read,
            Instant createdAt
    ) {
    }
}
