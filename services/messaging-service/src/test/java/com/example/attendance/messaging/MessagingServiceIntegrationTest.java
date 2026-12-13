package com.example.attendance.messaging;

import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationCreatedEvent;
import com.example.attendance.common.event.NotificationRequestedEvent;
import com.example.attendance.common.security.InternalAuthConstants;
import com.example.attendance.messaging.listener.NotificationWebSocketBridgeListener;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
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
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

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
class MessagingServiceIntegrationTest {

    private static final String JWT_SECRET = "test_messaging_jwt_secret_key_must_be_at_least_32_bytes_long";
    private static MockWebServer mockCoreServer;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private NotificationWebSocketBridgeListener wsBridgeListener;

    @MockBean
    private RabbitTemplate rabbitTemplate;

    @BeforeAll
    static void startMockCore() throws IOException {
        mockCoreServer = new MockWebServer();
        mockCoreServer.start();
    }

    @AfterAll
    static void stopMockCore() throws IOException {
        mockCoreServer.shutdown();
    }

    @DynamicPropertySource
    static void dynamicProps(DynamicPropertyRegistry registry) {
        registry.add("app.internal.core-base-url", () -> mockCoreServer.url("/").toString());
    }

    private String tokenFor(String userId, String role) {
        return Jwts.builder()
                .setSubject(userId)
                .claim("email", "user" + userId + "@iuh.edu.vn")
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(JWT_SECRET.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();
    }

    @Test
    void rejectsUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/messages/conversations"))
                .andExpect(status().isForbidden());
    }

    @Test
    void createsConversationSendsMessagePublishesPushAndEnforcesAccessControl() throws Exception {
        // 1. Mock Core validation for courseId=10, student=101, lecturer=201
        mockCoreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("""
                        {
                          "courseId": 10, "courseName": "Kiến Trúc Phần Mềm", "courseCode": "4203001",
                          "semesterId": 1, "semesterName": "HK1 2026-2027", "semesterActive": true,
                          "studentId": 101, "studentName": "Nguyễn Văn A", "studentCode": "21000001",
                          "lecturerId": 201, "lecturerName": "TS. Trần Thị B"
                        }
                        """));

        String studentToken = tokenFor("101", "STUDENT");
        String lecturerToken = tokenFor("201", "LECTURER");
        String outsiderToken = tokenFor("999", "STUDENT");

        MvcResult convRes = mockMvc.perform(post("/api/messages/conversations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courseId\":10,\"targetUserId\":201}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.conversationId").isNumber())
                .andReturn();

        RecordedRequest valReq = mockCoreServer.takeRequest();
        assertThat(valReq.getHeader(InternalAuthConstants.INTERNAL_API_KEY_HEADER)).isEqualTo("test-internal-key");

        Long convId = Long.valueOf(convRes.getResponse().getContentAsString().replaceAll(".*\"conversationId\":(\\d+).*", "$1"));

        // 2. Mock Core batch metadata for sendMessage
        mockCoreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("""
                        {
                          "users": {
                            "101": {"id":101,"name":"Nguyễn Văn A","role":"STUDENT","studentCode":"21000001"},
                            "201": {"id":201,"name":"TS. Trần Thị B","role":"LECTURER","studentCode":null}
                          },
                          "courses": {
                            "10": {"id":10,"name":"Kiến Trúc Phần Mềm","code":"4203001","semesterId":1,"semesterName":"HK1 2026-2027","semesterActive":true,"lecturerId":201}
                          }
                        }
                        """));

        mockMvc.perform(post("/api/messages/send")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"conversationId\":" + convId + ",\"content\":\"Thưa cô em xin phép vắng buổi sáng\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.senderName").value("Nguyễn Văn A"))
                .andExpect(jsonPath("$.content").value("Thưa cô em xin phép vắng buổi sáng"));

        // Verify RabbitMQ push-only event published for lecturer 201
        ArgumentCaptor<NotificationRequestedEvent> pushCaptor = ArgumentCaptor.forClass(NotificationRequestedEvent.class);
        verify(rabbitTemplate, atLeastOnce()).convertAndSend(
                eq(MessagingConstants.EVENTS_EXCHANGE),
                eq(MessagingConstants.ROUTING_KEY_NOTIFICATION_SEND),
                pushCaptor.capture());
        assertThat(pushCaptor.getValue().recipientUserIds()).containsExactly("201");
        assertThat(pushCaptor.getValue().pushOnly()).isTrue();

        // 3. Outsider cannot read conversation
        mockMvc.perform(get("/api/messages/conversations/" + convId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + outsiderToken))
                .andExpect(status().isBadRequest());

        // 4. Lecturer marks messages as read
        mockMvc.perform(put("/api/messages/conversations/" + convId + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + lecturerToken))
                .andExpect(status().isOk());
    }

    @Test
    void handlesNotificationCreatedWebSocketBridgeEventSafely() {
        NotificationCreatedEvent event = new NotificationCreatedEvent(
                "evt-ws-1", "55", "101", "SESSION_OPENED", "Điểm danh", "Mở phiên", "{}", false, Instant.now());
        wsBridgeListener.onNotificationCreated(event);
    }
}
