package com.example.attendance.ai.dto;

import java.time.Instant;

public class AiChatResponse {

    private final String answer;
    private final String model;
    private final long latencyMs;
    private final Instant createdAt;

    public AiChatResponse(String answer, String model, long latencyMs) {
        this.answer = answer;
        this.model = model;
        this.latencyMs = latencyMs;
        this.createdAt = Instant.now();
    }

    public String getAnswer() {
        return answer;
    }

    public String getModel() {
        return model;
    }

    public long getLatencyMs() {
        return latencyMs;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
