package com.example.attendance.config;

import com.openai.client.OpenAIClient;
import com.openai.client.okhttp.OpenAIOkHttpClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

@Configuration
public class AiConfig {

    @Bean
    @ConditionalOnProperty(name = "app.ai.enabled", havingValue = "true")
    public OpenAIClient openAIClient(
            @Value("${OPENAI_API_KEY:}") String apiKey,
            @Value("${app.ai.request-timeout-seconds}") long timeoutSeconds,
            @Value("${app.ai.max-retries}") int maxRetries) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException(
                    "OPENAI_API_KEY is required when AI_ENABLED=true");
        }

        return OpenAIOkHttpClient.builder()
                .apiKey(apiKey.trim())
                .timeout(Duration.ofSeconds(timeoutSeconds))
                .maxRetries(maxRetries)
                .build();
    }
}
