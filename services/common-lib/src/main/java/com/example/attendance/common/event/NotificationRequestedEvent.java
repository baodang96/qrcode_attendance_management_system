package com.example.attendance.common.event;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Async event published by Core Backend (SessionService, MessageService, AnnouncementService)
 * and consumed by notification-service to persist NotificationLog and deliver FCM push notifications.
 */
public record NotificationRequestedEvent(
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
