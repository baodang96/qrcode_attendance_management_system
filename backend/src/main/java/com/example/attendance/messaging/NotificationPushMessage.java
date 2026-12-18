package com.example.attendance.messaging;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Bản tin đẩy vào RabbitMQ ({@code notification.push.queue}) để gửi FCM/Expo Push Notification hàng loạt
 * theo cơ chế bất đồng bộ kèm Retry và Dead Letter Queue (DLQ).
 */
public record NotificationPushMessage(
        List<String> tokens,
        String type,
        String title,
        String body,
        Map<String, String> data,
        String targetDescription,
        Instant createdAt
) {}
