package com.example.attendance.ai.provider;

public record AiGenerationRequest(
        String instructions,
        String input,
        String model,
        long maxOutputTokens
) {
}
