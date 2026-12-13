package com.example.attendance.ai.provider;

import com.example.attendance.ai.exception.AiProviderException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
@ConditionalOnProperty(name = "app.ai.enabled", havingValue = "true")
public class GeminiProvider implements AiProvider {

    private static final String API_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent";

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String apiKey;
    private final Duration timeout;
    private final int maxRetries;

    public GeminiProvider(
            ObjectMapper objectMapper,
            @Value("${GEMINI_API_KEY:}") String apiKey,
            @Value("${app.ai.request-timeout-seconds}") long timeoutSeconds,
            @Value("${app.ai.max-retries}") int maxRetries) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is required when AI_ENABLED=true");
        }
        this.objectMapper = objectMapper;
        this.apiKey = apiKey.trim();
        this.timeout = Duration.ofSeconds(timeoutSeconds);
        this.maxRetries = Math.max(0, maxRetries);
        this.httpClient = HttpClient.newBuilder().connectTimeout(this.timeout).build();
    }

    @Override
    public AiGenerationResult generate(AiGenerationRequest request) {
        long startedAt = System.nanoTime();
        try {
            String body = objectMapper.writeValueAsString(
                    Map.of(
                            "system_instruction",
                            Map.of("parts", List.of(Map.of("text", request.instructions()))),
                            "contents",
                            List.of(Map.of("role", "user", "parts", List.of(Map.of("text", request.input())))),
                            "generationConfig",
                            Map.of("maxOutputTokens", request.maxOutputTokens(), "temperature", 0.2)));

            HttpRequest httpRequest = HttpRequest.newBuilder()
                    .uri(URI.create(API_URL.formatted(request.model())))
                    .timeout(timeout)
                    .header("Content-Type", "application/json")
                    .header("x-goog-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = sendWithRetry(httpRequest);
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw providerError(response.statusCode());
            }

            JsonNode root = objectMapper.readTree(response.body());
            String text = extractText(root);
            if (text.isBlank()) {
                throw new AiProviderException("AI_EMPTY_RESPONSE", "Gemini không trả về nội dung");
            }

            long latencyMs = (System.nanoTime() - startedAt) / 1_000_000;
            return new AiGenerationResult(text, request.model(), latencyMs);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (java.net.http.HttpTimeoutException ex) {
            throw new AiProviderException("AI_PROVIDER_TIMEOUT", "Gemini phản hồi quá chậm. Vui lòng thử lại.", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new AiProviderException("AI_PROVIDER_UNAVAILABLE", "Yêu cầu Gemini đã bị gián đoạn.", ex);
        } catch (Exception ex) {
            throw new AiProviderException(
                    "AI_PROVIDER_UNAVAILABLE", "Dịch vụ Gemini tạm thời không khả dụng. Vui lòng thử lại sau.", ex);
        }
    }

    private HttpResponse<String> sendWithRetry(HttpRequest request) throws java.io.IOException, InterruptedException {
        HttpResponse<String> response = null;
        for (int attempt = 0; attempt <= maxRetries; attempt++) {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            boolean retryable = response.statusCode() == 429 || response.statusCode() >= 500;
            if (!retryable || attempt == maxRetries) {
                return response;
            }
            Thread.sleep(300L * (attempt + 1));
        }
        return response;
    }

    private String extractText(JsonNode root) {
        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
        StringBuilder text = new StringBuilder();
        if (parts.isArray()) {
            for (JsonNode part : parts) {
                if (part.hasNonNull("text")) {
                    if (!text.isEmpty()) text.append('\n');
                    text.append(part.path("text").asText());
                }
            }
        }
        return text.toString().trim();
    }

    private AiProviderException providerError(int status) {
        if (status == 400 || status == 401 || status == 403) {
            return new AiProviderException(
                    "AI_PROVIDER_AUTHENTICATION_FAILED",
                    "Gemini API key hoặc model không hợp lệ. Vui lòng kiểm tra cấu hình.");
        }
        if (status == 429) {
            return new AiProviderException(
                    "AI_RATE_LIMITED", "Gemini đang giới hạn số lượng yêu cầu. Vui lòng thử lại sau.");
        }
        return new AiProviderException(
                "AI_PROVIDER_UNAVAILABLE", "Gemini tạm thời không khả dụng. Vui lòng thử lại sau.");
    }
}
