package com.example.attendance.notification.messaging;

import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationRequestedEvent;
import com.example.attendance.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class NotificationEventListener {

    private static final Logger log = LoggerFactory.getLogger(NotificationEventListener.class);

    private final NotificationService notificationService;

    public NotificationEventListener(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @RabbitListener(queues = MessagingConstants.QUEUE_NOTIFICATION_SEND)
    public void onNotificationRequested(NotificationRequestedEvent event) {
        log.info("Received NotificationRequestedEvent id={} type={} recipients={}",
                event.eventId(),
                event.type(),
                event.recipientUserIds() != null ? event.recipientUserIds().size() : 0);
        notificationService.handleNotificationRequested(event);
    }
}
