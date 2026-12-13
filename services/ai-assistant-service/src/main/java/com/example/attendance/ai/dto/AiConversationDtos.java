package com.example.attendance.ai.dto;

import com.example.attendance.ai.entity.AiConversation;
import com.example.attendance.ai.entity.AiMessage;
import com.example.attendance.ai.entity.AiRun;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiConversationDtos {
    private AiConversationDtos() {
    }

    public record CreateConversationRequest(@Size(max = 200) String title) {
    }

    public record UpdateConversationRequest(@Size(max = 200) String title, AiConversation.Status status) {
    }

    public record SendMessageRequest(@NotBlank @Size(max = 2000) String content, @NotNull UUID clientMessageId) {
    }

    public record ConversationSummary(
            Long id, String title, AiConversation.Status status, Instant createdAt, Instant updatedAt) {
    }

    public record MessageResponse(
            Long id, AiMessage.Role role, String content, AiMessage.Status status, Instant createdAt) {
    }

    public record ConversationDetail(
            Long id,
            String title,
            AiConversation.Status status,
            Instant createdAt,
            Instant updatedAt,
            List<MessageResponse> messages) {
    }

    public record AcceptedMessage(Long messageId, UUID runId, AiRun.Status status) {
    }

    public record RunResponse(
            UUID id,
            AiRun.Status status,
            MessageResponse answer,
            String errorCode,
            String errorMessage,
            int attemptCount,
            Instant createdAt,
            Instant finishedAt) {
    }
}
