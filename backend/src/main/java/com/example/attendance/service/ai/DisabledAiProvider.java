package com.example.attendance.service.ai;

import com.example.attendance.exception.AiProviderException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.ai.enabled", havingValue = "false", matchIfMissing = true)
public class DisabledAiProvider implements AiProvider {

    @Override
    public AiGenerationResult generate(AiGenerationRequest request) {
        throw new AiProviderException(
                "AI_DISABLED",
                "Trợ lý AI chưa được bật trên hệ thống");
    }
}
