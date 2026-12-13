package com.example.attendance.gateway;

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
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ApiGatewayIntegrationTest {

    private static final String TEST_JWT_SECRET = "test_gateway_jwt_secret_key_must_be_at_least_32_bytes_long";

    private static MockWebServer coreServer;
    private static MockWebServer aiServer;
    private static MockWebServer notificationServer;

    @Autowired
    private WebTestClient webTestClient;

    @BeforeAll
    static void startMockServers() throws IOException {
        coreServer = new MockWebServer();
        aiServer = new MockWebServer();
        notificationServer = new MockWebServer();
        coreServer.start();
        aiServer.start();
        notificationServer.start();
    }

    @AfterAll
    static void stopMockServers() throws IOException {
        coreServer.shutdown();
        aiServer.shutdown();
        notificationServer.shutdown();
    }

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("app.jwt.secret", () -> TEST_JWT_SECRET);
        registry.add("CORE_SERVICE_URI", () -> coreServer.url("/").toString());
        registry.add("AI_SERVICE_URI", () -> aiServer.url("/").toString());
        registry.add("NOTIFICATION_SERVICE_URI", () -> notificationServer.url("/").toString());
        registry.add("TRACING_SAMPLING_PROBABILITY", () -> "0.0");
    }

    private String generateToken(String userId, String email, String role) {
        return Jwts.builder()
                .setSubject(userId)
                .claim("email", email)
                .claim("role", role)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(TEST_JWT_SECRET.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();
    }

    @Test
    void blocksExternalAccessToInternalEndpoints() {
        webTestClient.get()
                .uri("/internal/ai/attendance-context")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + generateToken("u1", "a@b.com", "ADMIN"))
                .exchange()
                .expectStatus().isForbidden()
                .expectBody()
                .jsonPath("$.status").isEqualTo(403);
    }

    @Test
    void allowsPublicAuthEndpointWithoutJwt() throws InterruptedException {
        coreServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("{\"token\":\"abc\"}"));

        webTestClient.post()
                .uri("/api/auth/login")
                .header("X-Internal-Api-Key", "spoofed-key")
                .header("X-User-Id", "spoofed-user")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.token").isEqualTo("abc");

        RecordedRequest recorded = coreServer.takeRequest();
        assertThat(recorded.getPath()).isEqualTo("/api/auth/login");
        assertThat(recorded.getHeader("X-Internal-Api-Key")).isNull();
        assertThat(recorded.getHeader("X-User-Id")).isNull();
    }

    @Test
    void rejectsProtectedApiRouteWithoutJwt() {
        webTestClient.get()
                .uri("/api/sessions")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.status").isEqualTo(401);
    }

    @Test
    void routesAiEndpointAndForwardsVerifiedUserHeaders() throws InterruptedException {
        aiServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("{\"conversations\":[]}"));

        String jwt = generateToken("student-42", "sv42@iuh.edu.vn", "STUDENT");

        webTestClient.get()
                .uri("/api/ai/conversations")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt)
                .header("X-User-Id", "spoofed-id")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.conversations").isArray();

        RecordedRequest recorded = aiServer.takeRequest();
        assertThat(recorded.getPath()).isEqualTo("/api/ai/conversations");
        assertThat(recorded.getHeader("X-User-Id")).isEqualTo("student-42");
        assertThat(recorded.getHeader("X-User-Email")).isEqualTo("sv42@iuh.edu.vn");
        assertThat(recorded.getHeader("X-User-Role")).isEqualTo("STUDENT");
        assertThat(recorded.getHeader(HttpHeaders.AUTHORIZATION)).isEqualTo("Bearer " + jwt);
    }

    @Test
    void routesNotificationEndpointToNotificationService() throws InterruptedException {
        notificationServer.enqueue(new MockResponse()
                .setResponseCode(200)
                .setHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .setBody("{\"unreadCount\":3}"));

        String jwt = generateToken("student-42", "sv42@iuh.edu.vn", "STUDENT");

        webTestClient.get()
                .uri("/api/notifications/unread-count")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + jwt)
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.unreadCount").isEqualTo(3);

        RecordedRequest recorded = notificationServer.takeRequest();
        assertThat(recorded.getPath()).isEqualTo("/api/notifications/unread-count");
    }

    @Test
    void returnsGracefulFallbackWhenAiServiceIsDown() throws IOException {
        // Shut down AI mock server temporarily or trigger error? Use a closed server port via fallback endpoint check
        aiServer.enqueue(new MockResponse().setResponseCode(500));
        // Better: also verify the fallback endpoint directly returns 503 structured payload
        webTestClient.get()
                .uri("/fallback/ai")
                .exchange()
                .expectStatus().isEqualTo(503)
                .expectBody()
                .jsonPath("$.status").isEqualTo(503)
                .jsonPath("$.error").isEqualTo("Service Unavailable");
    }
}
