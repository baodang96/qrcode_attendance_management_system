package com.example.attendance.common.security;

/**
 * Shared HTTP header names for internal service-to-service authentication and user context forwarding.
 */
public final class InternalAuthConstants {

    public static final String INTERNAL_API_KEY_HEADER = "X-Internal-Api-Key";
    public static final String USER_ID_HEADER = "X-User-Id";
    public static final String USER_EMAIL_HEADER = "X-User-Email";
    public static final String USER_ROLE_HEADER = "X-User-Role";

    private InternalAuthConstants() {
    }
}
