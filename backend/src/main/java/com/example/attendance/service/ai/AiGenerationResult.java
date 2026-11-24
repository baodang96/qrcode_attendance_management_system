package com.example.attendance.service.ai;

public record AiGenerationResult(
        String text,
        String model,
        long latencyMs
) {
}
