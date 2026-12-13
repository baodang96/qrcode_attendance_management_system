package com.example.attendance.ai.provider;

public record AiGenerationResult(
        String text,
        String model,
        long latencyMs
) {
}
