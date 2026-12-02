package com.example.attendance.service.ai;

import com.example.attendance.exception.AiProviderException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DisabledAiProviderTest {

    @Test
    void generateReturnsSafeDisabledError() {
        DisabledAiProvider provider = new DisabledAiProvider();
        AiGenerationRequest request = new AiGenerationRequest(
                "instructions", "question", "model", 100);

        assertThatThrownBy(() -> provider.generate(request))
                .isInstanceOf(AiProviderException.class)
                .satisfies(error -> assertThat(((AiProviderException) error).getCode())
                        .isEqualTo("AI_DISABLED"))
                .hasMessage("Trợ lý AI chưa được bật trên hệ thống");
    }
}
