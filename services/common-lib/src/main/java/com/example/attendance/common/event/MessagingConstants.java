package com.example.attendance.common.event;

/**
 * RabbitMQ exchange, routing key, and queue names shared between Core Backend and Notification Service.
 */
public final class MessagingConstants {

    public static final String EVENTS_EXCHANGE = "attendance.events";
    public static final String DLX_EXCHANGE = "attendance.dlx";

    public static final String ROUTING_KEY_NOTIFICATION_SEND = "notification.send";
    public static final String ROUTING_KEY_NOTIFICATION_CREATED = "notification.created";

    public static final String QUEUE_NOTIFICATION_SEND = "notification.send.queue";
    public static final String QUEUE_NOTIFICATION_SEND_DLQ = "notification.send.dlq";
    public static final String QUEUE_CORE_WS_NOTIFICATION = "core.ws.notification.queue";

    private MessagingConstants() {
    }
}
