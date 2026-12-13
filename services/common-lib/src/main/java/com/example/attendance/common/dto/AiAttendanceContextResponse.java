package com.example.attendance.common.dto;

/**
 * Internal REST response contract returned by Core Backend's /internal/ai/attendance-context endpoint
 * and consumed by ai-assistant-service to build LLM prompts without direct access to Core tables.
 */
public record AiAttendanceContextResponse(
        String userId,
        String role,
        String fullName,
        String email,
        String contextText
) {
}
