package com.example.attendance.notification;

import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationCreatedEvent;
import com.example.attendance.common.event.NotificationRequestedEvent;
import com.example.attendance.notification.messaging.NotificationEventListener;
import com.example.attendance.notification.service.DeviceTokenService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificationServiceIntegrationTest {

    private static final String JWT_SECRET = "test_notification_jwt_secret_key_must_be_at_least_32_bytes_long";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private NotificationEventListener eventListener;

    @Autowired
    private DeviceTokenService deviceTokenService;

    @MockBean
    private RabbitTemplate rabbitTemplate;

    private String tokenFor(String userId, String role) {
        return Jwts.builder()
                .setSubject(userId)
                .claim("email", "sv" + userId + "@iuh.edu.vn")
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(JWT_SECRET.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();
    }

    @Test
    void rejectsUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/notifications"))
                .andExpect(status().isForbidden());
    }

    @Test
    void registersAndUnregistersDeviceToken() throws Exception {
        String token = tokenFor("501", "STUDENT");

        mockMvc.perform(post("/api/device-tokens/register")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fcmToken\":\"fcm-token-abc\",\"deviceInfo\":\"Expo iOS\"}"))
                .andExpect(status().isOk());

        assertThat(deviceTokenService.getActiveTokensForUser(501L)).contains("fcm-token-abc");

        mockMvc.perform(post("/api/device-tokens/unregister")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fcmToken\":\"fcm-token-abc\"}"))
                .andExpect(status().isOk());

        assertThat(deviceTokenService.getActiveTokensForUser(501L)).doesNotContain("fcm-token-abc");
    }

    @Test
    void consumesEventPersistsNotificationPublishesWsEventAndSupportsReadFlow() throws Exception {
        String token = tokenFor("701", "STUDENT");

        NotificationRequestedEvent event = new NotificationRequestedEvent(
                "evt-session-1",
                List.of("701"),
                "SESSION_OPENED",
                "Phiên điểm danh KTPM",
                "Giảng viên vừa mở điểm danh",
                Map.of("sessionId", "99", "senderName", "TS. Nguyễn Văn B"),
                false,
                Instant.now()
        );
        eventListener.onNotificationRequested(event);

        // Verify WS bridge event published back to RabbitMQ
        ArgumentCaptor<NotificationCreatedEvent> captor = ArgumentCaptor.forClass(NotificationCreatedEvent.class);
        verify(rabbitTemplate, atLeastOnce()).convertAndSend(
                eq(MessagingConstants.EVENTS_EXCHANGE),
                eq(MessagingConstants.ROUTING_KEY_NOTIFICATION_CREATED),
                captor.capture());
        assertThat(captor.getValue().userId()).isEqualTo("701");
        assertThat(captor.getValue().title()).isEqualTo("Phiên điểm danh KTPM");

        // Verify unread count and list via REST API
        mockMvc.perform(get("/api/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1));

        mockMvc.perform(get("/api/notifications")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Phiên điểm danh KTPM"))
                .andExpect(jsonPath("$[0].tag").value("TS. Nguyễn Văn B"))
                .andExpect(jsonPath("$[0].isRead").value(false));

        // Mark all as read
        mockMvc.perform(put("/api/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void pushOnlyEventDoesNotPolluteNotificationBellLogs() throws Exception {
        String token = tokenFor("801", "STUDENT");

        NotificationRequestedEvent chatPush = new NotificationRequestedEvent(
                "evt-msg-1",
                List.of("801"),
                "MESSAGE",
                "Tin nhắn mới",
                "Em ơi nộp bài nhé",
                Map.of("conversationId", "12"),
                true,
                Instant.now()
        );
        eventListener.onNotificationRequested(chatPush);

        mockMvc.perform(get("/api/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }
}
