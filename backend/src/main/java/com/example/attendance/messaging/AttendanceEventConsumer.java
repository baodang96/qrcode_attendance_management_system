package com.example.attendance.messaging;

import com.example.attendance.config.RabbitMqConfig;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.service.AiAnalyticsService;
import com.example.attendance.service.AttendanceScoreService;
import com.example.attendance.service.CacheInvalidationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Consumer lắng nghe hàng đợi {@code attendance.recorded.queue} để xử lý bất đồng bộ các tác vụ hậu điểm danh:
 * 1. Gọi AI Service chấm điểm gian lận (Isolation Forest + XGBoost)
 * 2. Tính toán lại điểm chuyên cần và trạng thái cảnh báo/cấm thi
 * 3. Tự động xóa cache báo cáo lớp và dự báo AI trong Redis
 */
@Component
@ConditionalOnProperty(name = "app.rabbitmq.enabled", havingValue = "true", matchIfMissing = true)
public class AttendanceEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(AttendanceEventConsumer.class);

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final AttendanceScoreService scoreService;
    private final AiAnalyticsService aiAnalyticsService;
    private final CacheInvalidationService cacheInvalidationService;

    @Autowired
    public AttendanceEventConsumer(
            AttendanceRecordRepository attendanceRecordRepository,
            AttendanceScoreService scoreService,
            @Autowired(required = false) AiAnalyticsService aiAnalyticsService,
            @Autowired(required = false) CacheInvalidationService cacheInvalidationService) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.scoreService = scoreService;
        this.aiAnalyticsService = aiAnalyticsService;
        this.cacheInvalidationService = cacheInvalidationService;
    }

    @RabbitListener(queues = RabbitMqConfig.ATTENDANCE_RECORDED_QUEUE)
    public void handleAttendanceRecorded(AttendanceRecordedEvent event) {
        if (event == null || event.recordId() == null) {
            return;
        }
        log.debug("Consuming attendance.recorded event: recordId={}, sessionId={}, courseId={}",
                event.recordId(), event.sessionId(), event.courseId());

        AttendanceRecord record = attendanceRecordRepository.findById(event.recordId()).orElse(null);
        if (record == null) {
            log.warn("AttendanceRecord {} not found when consuming attendance.recorded event", event.recordId());
            return;
        }

        // 1. Chấm điểm gian lận AI bất đồng bộ
        if (aiAnalyticsService != null) {
            aiAnalyticsService.scoreSingleRecordQuietly(record, event.usedPin());
        }

        // 2. Tính toán lại điểm chuyên cần cho phiên học
        if (event.sessionId() != null) {
            try {
                scoreService.calculateScoresForSession(String.valueOf(event.sessionId()));
            } catch (Exception ex) {
                log.warn("Async score recalculation failed for session {}: {}", event.sessionId(), ex.getMessage());
                throw ex;
            }
        }

        // 3. Tự động xóa cache báo cáo & dự báo AI trong Redis
        if (cacheInvalidationService != null) {
            cacheInvalidationService.evictCourseAttendanceCaches(event.courseId());
        }
    }
}
