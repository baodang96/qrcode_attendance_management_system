package com.example.attendance.messaging;

import com.example.attendance.config.RabbitMqConfig;
import com.example.attendance.service.FCMService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Consumer lắng nghe hàng đợi {@code notification.push.queue} để gửi thông báo đẩy qua FCM/Expo.
 * Khi gặp lỗi mạng/Firebase, ngoại lệ sẽ kích hoạt cơ chế Retry (exponential backoff tối đa 3 lần)
 * được cấu hình trong {@link RabbitMqConfig}; nếu vẫn thất bại, bản tin được chuyển sang {@code notification.push.dlq}.
 */
@Component
@ConditionalOnProperty(name = "app.rabbitmq.enabled", havingValue = "true", matchIfMissing = true)
public class NotificationPushConsumer {

    private static final Logger log = LoggerFactory.getLogger(NotificationPushConsumer.class);

    private final FCMService fcmService;

    public NotificationPushConsumer(FCMService fcmService) {
        this.fcmService = fcmService;
    }

    @RabbitListener(queues = RabbitMqConfig.NOTIFICATION_PUSH_QUEUE)
    public void handlePushNotification(NotificationPushMessage message) {
        if (message == null || message.tokens() == null || message.tokens().isEmpty()) {
            return;
        }
        log.debug("Dispatching queued push notification ({}) to {} token(s) [{}]",
                message.type(), message.tokens().size(), message.targetDescription());
        fcmService.sendMulticastNotification(
                message.tokens(),
                message.title(),
                message.body(),
                message.data()
        );
    }
}
