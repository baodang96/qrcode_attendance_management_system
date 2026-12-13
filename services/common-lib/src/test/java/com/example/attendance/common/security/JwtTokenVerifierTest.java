package com.example.attendance.common.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenVerifierTest {

    private static final String SECRET = "this_is_a_very_secure_jwt_secret_key_for_testing_2026";

    @Test
    void parsesValidTokenMatchingCoreJwtFormat() {
        String token = Jwts.builder()
                .setSubject("user-123")
                .claim("email", "student1@attendance.com")
                .claim("role", "STUDENT")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();

        JwtTokenVerifier verifier = new JwtTokenVerifier(SECRET);
        Optional<JwtUserPrincipal> parsed = verifier.parse(token);

        assertThat(verifier.isValid(token)).isTrue();
        assertThat(parsed).isPresent();
        assertThat(parsed.get().userId()).isEqualTo("user-123");
        assertThat(parsed.get().email()).isEqualTo("student1@attendance.com");
        assertThat(parsed.get().role()).isEqualTo("STUDENT");
    }

    @Test
    void rejectsExpiredToken() {
        String token = Jwts.builder()
                .setSubject("user-123")
                .claim("email", "student1@attendance.com")
                .claim("role", "STUDENT")
                .setIssuedAt(new Date(System.currentTimeMillis() - 120_000))
                .setExpiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();

        JwtTokenVerifier verifier = new JwtTokenVerifier(SECRET);
        assertThat(verifier.isValid(token)).isFalse();
        assertThat(verifier.parse(token)).isEmpty();
    }

    @Test
    void rejectsWrongSignatureOrMalformedToken() {
        String otherSecret = "another_totally_different_jwt_secret_key_for_testing_9999";
        String token = Jwts.builder()
                .setSubject("user-123")
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(otherSecret.getBytes(StandardCharsets.UTF_8)), SignatureAlgorithm.HS256)
                .compact();

        JwtTokenVerifier verifier = new JwtTokenVerifier(SECRET);
        assertThat(verifier.isValid(token)).isFalse();
        assertThat(verifier.isValid("not-a-jwt")).isFalse();
        assertThat(verifier.isValid(null)).isFalse();
        assertThat(verifier.isValid("   ")).isFalse();
    }

    @Test
    void extractsBearerTokenCorrectly() {
        assertThat(JwtTokenVerifier.extractBearerToken("Bearer abc.def.ghi")).isEqualTo("abc.def.ghi");
        assertThat(JwtTokenVerifier.extractBearerToken("Bearer   ")).isNull();
        assertThat(JwtTokenVerifier.extractBearerToken("Basic xyz")).isNull();
        assertThat(JwtTokenVerifier.extractBearerToken(null)).isNull();
    }

    @Test
    void rejectsBlankSecret() {
        assertThatThrownBy(() -> new JwtTokenVerifier("  "))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
