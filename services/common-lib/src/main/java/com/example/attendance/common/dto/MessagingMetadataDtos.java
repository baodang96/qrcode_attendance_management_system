package com.example.attendance.common.dto;

import java.util.List;
import java.util.Map;

/**
 * Shared internal REST contracts between messaging-service and Core Backend.
 */
public final class MessagingMetadataDtos {

    private MessagingMetadataDtos() {
    }

    public record UserSummary(
            Long id,
            String name,
            String role,
            String studentCode
    ) {
    }

    public record CourseSummary(
            Long id,
            String name,
            String code,
            Long semesterId,
            String semesterName,
            boolean semesterActive,
            Long lecturerId
    ) {
    }

    public record ConversationValidationResponse(
            Long courseId,
            String courseName,
            String courseCode,
            Long semesterId,
            String semesterName,
            boolean semesterActive,
            Long studentId,
            String studentName,
            String studentCode,
            Long lecturerId,
            String lecturerName
    ) {
    }

    public record MetadataBatchRequest(
            List<Long> userIds,
            List<Long> courseIds
    ) {
    }

    public record MetadataBatchResponse(
            Map<Long, UserSummary> users,
            Map<Long, CourseSummary> courses
    ) {
    }
}
