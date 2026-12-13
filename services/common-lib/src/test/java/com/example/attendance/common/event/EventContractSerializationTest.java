package com.example.attendance.common.event;

import com.example.attendance.common.dto.AiAttendanceContextResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class EventContractSerializationTest {

    private final ObjectMapper objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());

    @Test
    void roundTripsNotificationRequestedEvent() throws Exception {
        NotificationRequestedEvent event = new NotificationRequestedEvent(
                "evt-1",
                List.of("u1", "u2"),
                "SESSION_OPENED",
                "Phiên điểm danh mới",
                "Lớp KTPM đã mở điểm danh",
                Map.of("sessionId", "s1", "courseId", "c1"),
                false,
                Instant.parse("2026-12-13T08:00:00Z")
        );

        String json = objectMapper.writeValueAsString(event);
        NotificationRequestedEvent restored = objectMapper.readValue(json, NotificationRequestedEvent.class);

        assertThat(restored).isEqualTo(event);
    }

    @Test
    void roundTripsNotificationCreatedEvent() throws Exception {
        NotificationCreatedEvent event = new NotificationCreatedEvent(
                "evt-2",
                "notif-99",
                "u1",
                "ANNOUNCEMENT",
                "Thông báo nghỉ học",
                "Nghỉ buổi thứ 5",
                "{\"announcementId\":\"a1\"}",
                false,
                Instant.parse("2026-12-13T08:05:00Z")
        );

        String json = objectMapper.writeValueAsString(event);
        NotificationCreatedEvent restored = objectMapper.readValue(json, NotificationCreatedEvent.class);

        assertThat(restored).isEqualTo(event);
    }

    @Test
    void roundTripsAiAttendanceContextResponse() throws Exception {
        AiAttendanceContextResponse dto = new AiAttendanceContextResponse(
                "u1", "STUDENT", "Nguyễn Văn A", "student1@attendance.com", "Tóm tắt điểm danh..."
        );

        String json = objectMapper.writeValueAsString(dto);
        AiAttendanceContextResponse restored = objectMapper.readValue(json, AiAttendanceContextResponse.class);

        assertThat(restored).isEqualTo(dto);
    }
}
