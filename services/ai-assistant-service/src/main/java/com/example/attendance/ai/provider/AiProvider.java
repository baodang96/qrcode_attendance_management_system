package com.example.attendance.ai.provider;

public interface AiProvider {
    AiGenerationResult generate(AiGenerationRequest request);
}
