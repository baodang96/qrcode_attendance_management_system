package com.example.attendance.common.security;

/**
 * Immutable authenticated principal extracted from a verified JWT token.
 */
public record JwtUserPrincipal(String userId, String email, String role) {
}
