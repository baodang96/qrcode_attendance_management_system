package com.example.attendance.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.Optional;

/**
 * HTTP Client communicating with the Python FastAPI ai-service with short timeout and graceful degradation.
 */
@Component
public class AiAnalyticsClient {

    private static final Logger log = LoggerFactory.getLogger(AiAnalyticsClient.class);

    private final boolean enabled;
    private final RestClient restClient;

    public AiAnalyticsClient(
            @Value("${app.ai-analytics.url:http://localhost:8001}") String baseUrl,
            @Value("${app.ai-analytics.enabled:true}") boolean enabled,
            @Value("${app.ai-analytics.timeout-ms:2500}") int timeoutMs) {
        this.enabled = enabled;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Math.min(timeoutMs, 2500));
        factory.setReadTimeout(Math.max(timeoutMs, 8000));
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    public boolean isEnabled() {
        return enabled;
    }

    public boolean isAvailable() {
        if (!enabled) return false;
        try {
            Map<String, Object> resp = restClient.get()
                    .uri("/health")
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return resp != null && "ok".equals(resp.get("status"));
        } catch (Exception ex) {
            log.warn("AI Analytics Service health check failed: {}", ex.getMessage());
            return false;
        }
    }

    public Optional<Map<String, Object>> predictExamBanRisk(Map<String, Object> payload) {
        if (!enabled) return Optional.empty();
        try {
            Map<String, Object> resp = restClient.post()
                    .uri("/predict/exam-ban-risk")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(resp);
        } catch (Exception ex) {
            log.warn("AI Analytics Service /predict/exam-ban-risk unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<Map<String, Object>> predictFraudScore(Map<String, Object> payload) {
        if (!enabled) return Optional.empty();
        try {
            Map<String, Object> resp = restClient.post()
                    .uri("/predict/fraud-score")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(resp);
        } catch (Exception ex) {
            log.warn("AI Analytics Service /predict/fraud-score unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<Map<String, Object>> getModelsMetrics() {
        if (!enabled) return Optional.empty();
        try {
            Map<String, Object> resp = restClient.get()
                    .uri("/models/metrics")
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return Optional.ofNullable(resp);
        } catch (Exception ex) {
            log.warn("AI Analytics Service /models/metrics unavailable: {}", ex.getMessage());
            return Optional.empty();
        }
    }
}
