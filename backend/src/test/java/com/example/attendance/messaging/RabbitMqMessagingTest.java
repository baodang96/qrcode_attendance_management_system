package com.example.attendance.messaging;

import com.example.attendance.config.RabbitMqConfig;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.service.AiAnalyticsService;
import com.example.attendance.service.AttendanceScoreService;
import com.example.attendance.service.CacheInvalidationService;
import com.example.attendance.service.FCMService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RabbitMqMessagingTest {

    @Mock private AttendanceRecordRepository attendanceRecordRepository;

    static class FakeRabbitTemplate extends RabbitTemplate {
        record Sent(String exchange, String routingKey, Object payload) {}
        final List<Sent> sentMessages = new ArrayList<>();

        @Override
        public void convertAndSend(String exchange, String routingKey, Object object) {
            sentMessages.add(new Sent(exchange, routingKey, object));
        }
    }

    static class FakeAttendanceScoreService extends AttendanceScoreService {
        final List<String> recalculatedSessions = new ArrayList<>();

        FakeAttendanceScoreService() {
            super(null, null, null, null, null, null, null);
        }

        @Override
        public void calculateScoresForSession(String sessionId) {
            recalculatedSessions.add(sessionId);
        }
    }

    static class FakeAiAnalyticsService extends AiAnalyticsService {
        record Scored(Long recordId, boolean usedPin) {}
        final List<Scored> scoredRecords = new ArrayList<>();

        FakeAiAnalyticsService() {
            super(null, null, null, null, null, null);
        }

        @Override
        public void scoreSingleRecordQuietly(AttendanceRecord record, boolean usedPin) {
            scoredRecords.add(new Scored(record.getId(), usedPin));
        }
    }

    static class FakeCacheInvalidationService extends CacheInvalidationService {
        final List<Long> evictedCourses = new ArrayList<>();

        FakeCacheInvalidationService() {
            super(null);
        }

        @Override
        public void evictCourseAttendanceCaches(Long courseId) {
            evictedCourses.add(courseId);
        }
    }

    static class FakeFcmService extends FCMService {
        final List<List<String>> dispatchedTokens = new ArrayList<>();
        boolean failNext = false;

        FakeFcmService() {
            super(null, new ObjectMapper());
        }

        @Override
        public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
            if (failNext) {
                throw new RuntimeException("FCM temporary timeout");
            }
            dispatchedTokens.add(List.copyOf(tokens));
            return tokens.size();
        }
    }

    @Test
    void attendanceEventPublisher_sendsToExpectedExchangeAndRoutingKey() {
        FakeRabbitTemplate rabbitTemplate = new FakeRabbitTemplate();
        AttendanceEventPublisher publisher = new AttendanceEventPublisher(rabbitTemplate, true);
        AttendanceRecordedEvent event = new AttendanceRecordedEvent(1L, 10L, 55L, 101L, false, Instant.now());

        boolean ok = publisher.publishAttendanceRecorded(event);

        assertThat(ok).isTrue();
        assertThat(rabbitTemplate.sentMessages).hasSize(1);
        assertThat(rabbitTemplate.sentMessages.get(0).exchange()).isEqualTo(RabbitMqConfig.EVENTS_EXCHANGE);
        assertThat(rabbitTemplate.sentMessages.get(0).routingKey()).isEqualTo(RabbitMqConfig.ATTENDANCE_RECORDED_ROUTING_KEY);
        assertThat(rabbitTemplate.sentMessages.get(0).payload()).isEqualTo(event);
    }

    @Test
    void attendanceEventConsumer_runsFraudScoringScoreRecalcAndCacheEviction() {
        AttendanceRecord record = new AttendanceRecord();
        record.setId(1L);
        when(attendanceRecordRepository.findById(1L)).thenReturn(Optional.of(record));

        FakeAttendanceScoreService scoreService = new FakeAttendanceScoreService();
        FakeAiAnalyticsService aiAnalyticsService = new FakeAiAnalyticsService();
        FakeCacheInvalidationService cacheInvalidationService = new FakeCacheInvalidationService();

        AttendanceEventConsumer consumer = new AttendanceEventConsumer(
                attendanceRecordRepository, scoreService, aiAnalyticsService, cacheInvalidationService);

        AttendanceRecordedEvent event = new AttendanceRecordedEvent(1L, 10L, 55L, 101L, true, Instant.now());
        consumer.handleAttendanceRecorded(event);

        assertThat(aiAnalyticsService.scoredRecords).containsExactly(new FakeAiAnalyticsService.Scored(1L, true));
        assertThat(scoreService.recalculatedSessions).containsExactly("10");
        assertThat(cacheInvalidationService.evictedCourses).containsExactly(55L);
    }

    @Test
    void notificationQueuePublisher_publishesBulkPushMessage() {
        FakeRabbitTemplate rabbitTemplate = new FakeRabbitTemplate();
        NotificationQueuePublisher publisher = new NotificationQueuePublisher(rabbitTemplate, true);
        NotificationPushMessage msg = new NotificationPushMessage(
                List.of("tok-1", "tok-2"),
                "SESSION_OPENED",
                "Mở phiên điểm danh",
                "Vào điểm danh ngay",
                Map.of("sessionId", "10"),
                "2 users",
                Instant.now()
        );

        boolean ok = publisher.publishPushNotification(msg);

        assertThat(ok).isTrue();
        assertThat(rabbitTemplate.sentMessages).hasSize(1);
        assertThat(rabbitTemplate.sentMessages.get(0).exchange()).isEqualTo(RabbitMqConfig.EVENTS_EXCHANGE);
        assertThat(rabbitTemplate.sentMessages.get(0).routingKey()).isEqualTo(RabbitMqConfig.NOTIFICATION_PUSH_ROUTING_KEY);
        assertThat(rabbitTemplate.sentMessages.get(0).payload()).isEqualTo(msg);
    }

    @Test
    void notificationPushConsumer_dispatchesFcmAndPropagatesFailureForRetryDlq() {
        FakeFcmService fcmService = new FakeFcmService();
        NotificationPushConsumer consumer = new NotificationPushConsumer(fcmService);
        NotificationPushMessage msg = new NotificationPushMessage(
                List.of("tok-1"),
                "ANNOUNCEMENT",
                "Thông báo",
                "Nội dung",
                Map.of("type", "ANNOUNCEMENT"),
                "1 user",
                Instant.now()
        );

        consumer.handlePushNotification(msg);
        assertThat(fcmService.dispatchedTokens).containsExactly(List.of("tok-1"));

        fcmService.failNext = true;
        assertThatThrownBy(() -> consumer.handlePushNotification(msg))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("FCM temporary timeout");
    }

    @Test
    void rabbitMqConfig_declaresDeadLetterArgumentsOnMainQueues() {
        RabbitMqConfig config = new RabbitMqConfig();

        Queue attendanceQueue = config.attendanceRecordedQueue();
        assertThat(attendanceQueue.getArguments())
                .containsEntry("x-dead-letter-exchange", RabbitMqConfig.DLX_EXCHANGE)
                .containsEntry("x-dead-letter-routing-key", RabbitMqConfig.ATTENDANCE_RECORDED_DLQ_ROUTING_KEY);

        Queue notificationQueue = config.notificationPushQueue();
        assertThat(notificationQueue.getArguments())
                .containsEntry("x-dead-letter-exchange", RabbitMqConfig.DLX_EXCHANGE)
                .containsEntry("x-dead-letter-routing-key", RabbitMqConfig.NOTIFICATION_PUSH_DLQ_ROUTING_KEY);
    }
}
