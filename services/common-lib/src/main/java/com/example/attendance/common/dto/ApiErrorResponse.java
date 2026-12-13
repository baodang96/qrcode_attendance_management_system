package com.example.attendance.common.dto;

import java.time.Instant;

/**
 * Standardized JSON error payload across API Gateway and microservices.
 */
public record ApiErrorResponse(
        int status,
        String error,
        String message,
        String path,
        Instant timestamp
) {
    public static ApiErrorResponse of(int status, String error, String message, String path) {
        return new ApiErrorResponse(status, error, message, path, Instant.now());
    }
}
