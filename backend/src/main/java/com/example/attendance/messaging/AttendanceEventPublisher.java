package com.example.attendance.messaging;

import com.example.attendance.config.RabbitMqConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Publisher gửi sự kiện {@link AttendanceRecordedEvent} lên exchange {@code attendance.events.exchange}
 * với routing key {@code attendance.recorded}.
 */
@Service
public class AttendanceEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(AttendanceEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;
    private final boolean rabbitEnabled;

    @Autowired
    public AttendanceEventPublisher(
            @Autowired(required = false) RabbitTemplate rabbitTemplate,
            @Value("${app.rabbitmq.enabled:true}") boolean rabbitEnabled) {
        this.rabbitTemplate = rabbitTemplate;
        this.rabbitEnabled = rabbitEnabled;
    }

    public boolean isEnabled() {
        return rabbitEnabled && rabbitTemplate != null;
    }

    /**
     * Đẩy sự kiện điểm danh vào RabbitMQ. Trả về {@code true} nếu publish thành công,
     * {@code false} nếu RabbitMQ đang tắt hoặc gặp lỗi kết nối (để caller fallback đồng bộ).
     */
    public boolean publishAttendanceRecorded(AttendanceRecordedEvent event) {
        if (!isEnabled() || event == null) {
            return false;
        }
        try {
            rabbitTemplate.convertAndSend(
                    RabbitMqConfig.EVENTS_EXCHANGE,
                    RabbitMqConfig.ATTENDANCE_RECORDED_ROUTING_KEY,
                    event
            );
            log.debug("Published attendance.recorded event for recordId={}, sessionId={}",
                    event.recordId(), event.sessionId());
            return true;
        } catch (Exception ex) {
            log.warn("Failed to publish attendance.recorded event for recordId={} (will fallback synchronously): {}",
                    event.recordId(), ex.getMessage());
            return false;
        }
    }
}
