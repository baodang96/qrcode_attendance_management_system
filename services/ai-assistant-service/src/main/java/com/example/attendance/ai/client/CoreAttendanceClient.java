package com.example.attendance.ai.client;

import com.example.attendance.common.dto.AiAttendanceContextResponse;
import com.example.attendance.common.security.InternalAuthConstants;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Sync REST client calling Core Backend's /internal/ai/attendance-context endpoint
 * with X-Internal-Api-Key and Resilience4j Circuit Breaker + Retry protection.
 */
@Component
public class CoreAttendanceClient {

    private static final Logger log = LoggerFactory.getLogger(CoreAttendanceClient.class);

    private final RestClient restClient;
    private final String internalApiKey;

    public CoreAttendanceClient(
            RestClient.Builder restClientBuilder,
            @Value("${app.internal.core-base-url}") String coreBaseUrl,
            @Value("${app.internal.api-key}") String internalApiKey) {
        this.restClient = restClientBuilder.baseUrl(coreBaseUrl).build();
        this.internalApiKey = internalApiKey;
    }

    @Retry(name = "coreAttendanceContext")
    @CircuitBreaker(name = "coreAttendanceContext", fallbackMethod = "fallbackContext")
    public AiAttendanceContextResponse fetchAttendanceContext(Long userId) {
        AiAttendanceContextResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/internal/ai/attendance-context")
                        .queryParam("userId", userId)
                        .build())
                .header(InternalAuthConstants.INTERNAL_API_KEY_HEADER, internalApiKey)
                .retrieve()
                .body(AiAttendanceContextResponse.class);

        if (response == null) {
            throw new IllegalStateException("Empty attendance context returned from Core service");
        }
        return response;
    }

    @SuppressWarnings("unused")
    private AiAttendanceContextResponse fallbackContext(Long userId, Throwable ex) {
        log.warn("Circuit breaker fallback triggered while fetching attendance context for user {}: {}",
                userId, ex.getMessage());
        return new AiAttendanceContextResponse(
                String.valueOf(userId),
                "UNKNOWN",
                "Người dùng",
                "",
                "{\"unavailable\":true,\"reason\":\"Dịch vụ dữ liệu điểm danh tạm thời không phản hồi. Hãy thông báo chưa đủ dữ liệu chuyên cần lúc này.\"}"
        );
    }
}
