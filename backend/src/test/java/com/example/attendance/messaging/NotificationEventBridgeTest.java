package com.example.attendance.messaging;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class NotificationEventBridgeTest {

    @Test
    void publishesNotificationRequestedPayloadToAttendanceEventsExchange() {
        RabbitTemplate rabbitTemplate = mock(RabbitTemplate.class);
        NotificationEventPublisher publisher = new NotificationEventPublisher(rabbitTemplate);

        publisher.publish(
                List.of(10L, 20L),
                "SESSION_OPENED",
                "Mở phiên điểm danh",
                "Lớp KTPM đã mở điểm danh",
                Map.of("sessionId", "55"),
                false
        );

        ArgumentCaptor<NotificationEventPublisher.NotificationRequestedPayload> captor =
                ArgumentCaptor.forClass(NotificationEventPublisher.NotificationRequestedPayload.class);
        verify(rabbitTemplate).convertAndSend(
                eq(CoreRabbitConfig.EVENTS_EXCHANGE),
                eq(CoreRabbitConfig.ROUTING_KEY_NOTIFICATION_SEND),
                captor.capture());

        NotificationEventPublisher.NotificationRequestedPayload payload = captor.getValue();
        assertThat(payload.recipientUserIds()).containsExactly("10", "20");
        assertThat(payload.type()).isEqualTo("SESSION_OPENED");
        assertThat(payload.pushOnly()).isFalse();
        assertThat(payload.data()).containsEntry("sessionId", "55");
    }

    @Test
    void forwardsNotificationCreatedPayloadToStompWebSocketUserQueue() {
        SimpMessagingTemplate messagingTemplate = mock(SimpMessagingTemplate.class);
        CoreWebSocketNotificationListener listener = new CoreWebSocketNotificationListener(messagingTemplate);

        CoreWebSocketNotificationListener.NotificationCreatedPayload event =
                new CoreWebSocketNotificationListener.NotificationCreatedPayload(
                        "evt-9",
                        "123",
                        "42",
                        "ANNOUNCEMENT",
                        "Thông báo mới",
                        "Nội dung",
                        "{\"courseId\":\"5\"}",
                        false,
                        Instant.now()
                );

        listener.onNotificationCreated(event);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> dtoCaptor = ArgumentCaptor.forClass(Map.class);
        verify(messagingTemplate).convertAndSendToUser(eq("42"), eq("/queue/notifications"), dtoCaptor.capture());
        assertThat(dtoCaptor.getValue()).containsEntry("id", "123");
        assertThat(dtoCaptor.getValue()).containsEntry("title", "Thông báo mới");
    }
}
