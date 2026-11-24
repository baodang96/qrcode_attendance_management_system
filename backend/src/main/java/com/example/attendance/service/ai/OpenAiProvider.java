package com.example.attendance.service.ai;

import com.example.attendance.exception.AiProviderException;
import com.openai.client.OpenAIClient;
import com.openai.models.responses.Response;
import com.openai.models.responses.ResponseCreateParams;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

@Component
@ConditionalOnProperty(name = "app.ai.enabled", havingValue = "true")
public class OpenAiProvider implements AiProvider {

    private final OpenAIClient client;

    public OpenAiProvider(OpenAIClient client) {
        this.client = client;
    }

    @Override
    public AiGenerationResult generate(AiGenerationRequest request) {
        long startedAt = System.nanoTime();
        try {
            ResponseCreateParams params = ResponseCreateParams.builder()
                    .model(request.model())
                    .instructions(request.instructions())
                    .input(request.input())
                    .maxOutputTokens(request.maxOutputTokens())
                    .build();

            Response response = client.responses().create(params);
            String text = response.output().stream()
                    .flatMap(item -> item.message().stream())
                    .flatMap(message -> message.content().stream())
                    .flatMap(content -> content.outputText().stream())
                    .map(outputText -> outputText.text())
                    .collect(Collectors.joining("\n"))
                    .trim();

            if (text.isBlank()) {
                throw new AiProviderException(
                        "AI_EMPTY_RESPONSE",
                        "Dịch vụ AI không trả về nội dung");
            }

            long latencyMs = (System.nanoTime() - startedAt) / 1_000_000;
            return new AiGenerationResult(text, request.model(), latencyMs);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new AiProviderException(
                    "AI_PROVIDER_UNAVAILABLE",
                    "Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.",
                    ex);
        }
    }
}
