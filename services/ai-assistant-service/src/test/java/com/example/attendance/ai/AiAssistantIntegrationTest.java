package com.example.attendance.ai;

import com.example.attendance.ai.client.CoreAttendanceClient;
import com.example.attendance.ai.provider.AiGenerationRequest;
import com.example.attendance.ai.provider.AiGenerationResult;
import com.example.attendance.ai.provider.AiProvider;
import com.example.attendance.common.dto.AiAttendanceContextResponse;
import com.example.attendance.common.security.InternalAuthConstants;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import okhttp3.mockwebserver.MockResponse;
import okhttp3.mockwebserver.MockWebServer;
import okhttp3.mockwebserver.RecordedRequest;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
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
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiAssistantIntegrationTest {

    private static final String JWT_SECRET = "test_ai_service_jwt_secret_key_must_be_at_least_32_bytes_long";
    private static MockWebServer mockCoreServer;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CoreAttendanceClient coreAttendanceClient;

    @MockBean
    private AiProvider aiProvider;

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
        mockMvc.perform(get("/api/ai/conversations"))
                .andExpect(status().isForbidden());
    }

    @Test
    void createsListsAndEnforcesOwnershipOnConversations() throws Exception {
        String student1Token = tokenFor("101", "STUDENT");
        String student2Token = tokenFor("202", "STUDENT");

        MvcResult createResult = mockMvc.perform(post("/api/ai/conversations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hỏi về điểm danh KTPM\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Hỏi về điểm danh KTPM"))
                .andReturn();

        String body = createResult.getResponse().getContentAsString();
        Long convId = Long.valueOf(body.replaceAll(".*\"id\":(\\d+).*", "$1"));

        mockMvc.perform(get("/api/ai/conversations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + student1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(convId));

        mockMvc.perform(get("/api/ai/conversations/" + convId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + student2Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void fetchesAttendanceContextFromCoreWithInternalApiKeyAndHandlesFallback() throws Exception {
        mockCoreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("""
                        {"userId":"101","role":"STUDENT","fullName":"Nguyễn Văn A","email":"sv101@iuh.edu.vn","contextText":"{\\"scope\\":\\"SELF_ONLY\\"}"}
                        """));

        AiAttendanceContextResponse ctx = coreAttendanceClient.fetchAttendanceContext(101L);
        assertThat(ctx.fullName()).isEqualTo("Nguyễn Văn A");
        assertThat(ctx.role()).isEqualTo("STUDENT");

        RecordedRequest recorded = mockCoreServer.takeRequest();
        assertThat(recorded.getPath()).isEqualTo("/internal/ai/attendance-context?userId=101");
        assertThat(recorded.getHeader(InternalAuthConstants.INTERNAL_API_KEY_HEADER)).isEqualTo("test-internal-key");

        // Now simulate Core 500 error (2 attempts for retry) -> Resilience4j fallback returns graceful degraded context
        mockCoreServer.enqueue(new MockResponse().setResponseCode(500));
        mockCoreServer.enqueue(new MockResponse().setResponseCode(500));

        AiAttendanceContextResponse degraded = coreAttendanceClient.fetchAttendanceContext(101L);
        assertThat(degraded.role()).isEqualTo("UNKNOWN");
        assertThat(degraded.contextText()).contains("unavailable");
    }

    @Test
    void chatEndpointIntegratesCoreContextAndAiProvider() throws Exception {
        mockCoreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("""
                        {"userId":"101","role":"STUDENT","fullName":"Nguyễn Văn A","email":"sv101@iuh.edu.vn","contextText":"{}"}
                        """));

        when(aiProvider.generate(any(AiGenerationRequest.class)))
                .thenReturn(new AiGenerationResult("Bạn đang có tỷ lệ an toàn 100%.", "gemini-test", 42L));

        mockMvc.perform(post("/api/ai/chat")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenFor("101", "STUDENT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"Tình hình chuyên cần của em thế nào?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").value("Bạn đang có tỷ lệ an toàn 100%."))
                .andExpect(jsonPath("$.model").value("gemini-test"));
    }

    @Test
    void sendMessageIsIdempotentByClientMessageId() throws Exception {
        String token = tokenFor("303", "STUDENT");
        MvcResult created = mockMvc.perform(post("/api/ai/conversations")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isCreated())
                .andReturn();
        Long convId = Long.valueOf(created.getResponse().getContentAsString().replaceAll(".*\"id\":(\\d+).*", "$1"));

        mockCoreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("{\"userId\":\"303\",\"role\":\"STUDENT\",\"fullName\":\"SV 303\",\"email\":\"sv303@iuh.edu.vn\",\"contextText\":\"{}\"}"));
        when(aiProvider.generate(any())).thenReturn(new AiGenerationResult("Trả lời mẫu", "gemini-test", 10L));

        UUID clientMsgId = UUID.randomUUID();
        String payload = "{\"content\":\"Xin chào AI\",\"clientMessageId\":\"" + clientMsgId + "\"}";

        MvcResult first = mockMvc.perform(post("/api/ai/conversations/" + convId + "/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isAccepted())
                .andReturn();

        MvcResult second = mockMvc.perform(post("/api/ai/conversations/" + convId + "/messages")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isAccepted())
                .andReturn();

        assertThat(second.getResponse().getContentAsString())
                .contains(first.getResponse().getContentAsString().replaceAll(".*\"runId\":\"([^\"]+)\".*", "$1"));
    }
}
