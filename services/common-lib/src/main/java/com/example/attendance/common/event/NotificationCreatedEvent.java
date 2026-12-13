package com.example.attendance.common.event;

import java.time.Instant;

/**
 * Async event published by notification-service after persisting a NotificationLog
 * so Core Backend can push real-time bell updates over its existing STOMP WebSocket connection.
 */
public record NotificationCreatedEvent(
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
