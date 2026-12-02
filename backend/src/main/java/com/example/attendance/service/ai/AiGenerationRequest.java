package com.example.attendance.service.ai;

public record AiGenerationRequest(
        String instructions,
        String input,
        String model,
        long maxOutputTokens
) {
}
