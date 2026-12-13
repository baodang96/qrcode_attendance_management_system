package com.example.attendance.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@ConditionalOnProperty(name = "app.microservices.notification-mq.enabled", havingValue = "true")
public class NotificationEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;

    public NotificationEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void publish(
            List<Long> recipientUserIds,
            String type,
            String title,
            String body,
            Map<String, String> data,
            boolean pushOnly) {
        if (recipientUserIds == null || recipientUserIds.isEmpty()) {
            return;
        }
        NotificationRequestedPayload payload = new NotificationRequestedPayload(
                UUID.randomUUID().toString(),
                recipientUserIds.stream().map(String::valueOf).toList(),
                type,
                title,
                body,
                data != null ? data : Map.of(),
                pushOnly,
                Instant.now()
        );
        try {
            rabbitTemplate.convertAndSend(
                    CoreRabbitConfig.EVENTS_EXCHANGE,
                    CoreRabbitConfig.ROUTING_KEY_NOTIFICATION_SEND,
                    payload);
            log.info("Published NotificationRequestedEvent id={} type={} recipients={} pushOnly={}",
                    payload.eventId(), type, recipientUserIds.size(), pushOnly);
        } catch (Exception ex) {
            log.error("Failed to publish NotificationRequestedEvent id={}: {}", payload.eventId(), ex.getMessage());
        }
    }

    public record NotificationRequestedPayload(
            String eventId,
            List<String> recipientUserIds,
            String type,
            String title,
            String body,
            Map<String, String> data,
            boolean pushOnly,
            Instant createdAt
    ) {
    }
}
