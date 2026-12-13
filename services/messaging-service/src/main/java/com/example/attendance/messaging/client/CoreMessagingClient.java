package com.example.attendance.messaging.client;

import com.example.attendance.common.dto.MessagingMetadataDtos.*;
import com.example.attendance.common.security.InternalAuthConstants;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@Component
public class CoreMessagingClient {

    private static final Logger log = LoggerFactory.getLogger(CoreMessagingClient.class);

    private final RestClient restClient;
    private final String internalApiKey;

    public CoreMessagingClient(
            RestClient.Builder restClientBuilder,
            @Value("${app.internal.core-base-url}") String coreBaseUrl,
            @Value("${app.internal.api-key}") String internalApiKey) {
        this.restClient = restClientBuilder.baseUrl(coreBaseUrl).build();
        this.internalApiKey = internalApiKey;
    }

    @Retry(name = "coreMessagingClient")
    @CircuitBreaker(name = "coreMessagingClient")
    public ConversationValidationResponse validateConversation(Long courseId, Long userId1, Long userId2) {
        ConversationValidationResponse response = restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/internal/messaging/validate-conversation")
                        .queryParam("courseId", courseId)
                        .queryParam("userId1", userId1)
                        .queryParam("userId2", userId2)
                        .build())
                .header(InternalAuthConstants.INTERNAL_API_KEY_HEADER, internalApiKey)
                .retrieve()
                .body(ConversationValidationResponse.class);
        if (response == null) {
            throw new IllegalStateException("Không thể xác thực quyền hội thoại với dịch vụ lõi");
        }
        return response;
    }

    @Retry(name = "coreMessagingClient")
    @CircuitBreaker(name = "coreMessagingClient", fallbackMethod = "fallbackMetadata")
    public MetadataBatchResponse fetchMetadata(Collection<Long> userIds, Collection<Long> courseIds) {
        List<Long> uids = userIds == null ? List.of() : userIds.stream().distinct().toList();
        List<Long> cids = courseIds == null ? List.of() : courseIds.stream().distinct().toList();
        if (uids.isEmpty() && cids.isEmpty()) {
            return new MetadataBatchResponse(Map.of(), Map.of());
        }
        MetadataBatchResponse response = restClient.post()
                .uri("/internal/messaging/metadata")
                .header(InternalAuthConstants.INTERNAL_API_KEY_HEADER, internalApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new MetadataBatchRequest(uids, cids))
                .retrieve()
                .body(MetadataBatchResponse.class);
        return response != null ? response : new MetadataBatchResponse(Map.of(), Map.of());
    }

    @SuppressWarnings("unused")
    private MetadataBatchResponse fallbackMetadata(Collection<Long> userIds, Collection<Long> courseIds, Throwable ex) {
        log.warn("Circuit breaker fallback triggered while fetching messaging metadata: {}", ex.getMessage());
        return new MetadataBatchResponse(Map.of(), Map.of());
    }
}
