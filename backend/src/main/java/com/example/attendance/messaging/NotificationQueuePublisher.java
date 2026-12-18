package com.example.attendance.messaging;

import com.example.attendance.config.RabbitMqConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Publisher đẩy yêu cầu gửi FCM/Expo Push Notification hàng loạt vào RabbitMQ ({@code notification.push.queue}).
 */
@Service
public class NotificationQueuePublisher {

    private static final Logger log = LoggerFactory.getLogger(NotificationQueuePublisher.class);

    private final RabbitTemplate rabbitTemplate;
    private final boolean rabbitEnabled;

    @Autowired
    public NotificationQueuePublisher(
            @Autowired(required = false) RabbitTemplate rabbitTemplate,
            @Value("${app.rabbitmq.enabled:true}") boolean rabbitEnabled) {
        this.rabbitTemplate = rabbitTemplate;
        this.rabbitEnabled = rabbitEnabled;
    }

    public boolean isEnabled() {
        return rabbitEnabled && rabbitTemplate != null;
    }

    /**
     * Đẩy bản tin push vào RabbitMQ. Trả về {@code true} nếu gửi lên queue thành công,
     * {@code false} nếu RabbitMQ tắt hoặc lỗi kết nối (để NotificationService fallback gửi trực tiếp).
     */
    public boolean publishPushNotification(NotificationPushMessage message) {
        if (!isEnabled() || message == null || message.tokens() == null || message.tokens().isEmpty()) {
            return false;
        }
        try {
            rabbitTemplate.convertAndSend(
                    RabbitMqConfig.EVENTS_EXCHANGE,
                    RabbitMqConfig.NOTIFICATION_PUSH_ROUTING_KEY,
                    message
            );
            log.debug("Queued push notification ({}) for {} token(s) [{}]",
                    message.type(), message.tokens().size(), message.targetDescription());
            return true;
        } catch (Exception ex) {
            log.warn("Failed to enqueue push notification for {} (will fallback directly): {}",
                    message.targetDescription(), ex.getMessage());
            return false;
        }
    }
}
