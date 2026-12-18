package com.example.attendance.integration;

import com.example.attendance.config.DataInitializer;
import com.example.attendance.dto.LoginRequest;
import com.example.attendance.entity.RefreshToken;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.RefreshTokenRepository;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.security.JwtTokenProvider;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(AuthRefreshTokenTest.NoOpStartupConfig.class)
@TestPropertySource(properties = {
        "spring.main.allow-bean-definition-overriding=true",
        "SERVER_PORT=0",
        "app.jwt.secret=dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjZfZm9yX3Rlc3Rpbmc=",
        "QR_DEFAULT_DURATION_MINUTES=15",
        "CORS_ALLOWED_ORIGINS=*",
        "app.firebase.credentials-path=nonexistent-firebase-test.json"
})
class AuthRefreshTokenTest {

    @TestConfiguration
    static class NoOpStartupConfig {
        @Bean
        @Primary
        public DataInitializer dataInitializer() {
            return new DataInitializer(null, null, null, null, null, null, null, null, null, null, null) {
                @Override
                public void run(String... args) {
                }
            };
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtTokenProvider jwtTokenProvider;

    private User student;

    @BeforeEach
    void setUp() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();

        student = new User("SV Refresh", "sv.refresh@test.com", passwordEncoder.encode("Pass@123"), Role.STUDENT, "Nam");
        student.setStudentCode("SV2026001");
        student.setStatus(true);
        student = userRepository.saveAndFlush(student);
    }

    @AfterEach
    void tearDown() {
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void defaultJwtConfiguration_is30MinutesAccessAnd7DaysRefresh() {
        assertThat(jwtTokenProvider.getExpirationMs()).isEqualTo(1_800_000L);
        assertThat(jwtTokenProvider.getRefreshExpirationMs()).isEqualTo(604_800_000L);
    }

    @Test
    void loginRefreshAndLogoutFlow_rotatesTokensAndRejectsReuseOrExpiredAccessToken() throws Exception {
        // 1. Login trả về accessToken (30p) và refreshToken (7 ngày)
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("sv.refresh@test.com", "Pass@123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String initialAccess = loginJson.get("accessToken").asText();
        String initialRefresh = loginJson.get("refreshToken").asText();

        RefreshToken storedInitial = refreshTokenRepository.findByToken(initialRefresh).orElseThrow();
        long refreshLifetimeMs = storedInitial.getExpiresAt().toEpochMilli() - Instant.now().toEpochMilli();
        assertThat(refreshLifetimeMs).isBetween(604_700_000L, 604_810_000L);

        // 2. Access token hợp lệ truy cập được /api/users/me
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + initialAccess))
                .andExpect(status().isOk());

        // 3. Access token hết hạn trả về HTTP 401 (để client tự refresh)
        JwtTokenProvider expiredProvider = new JwtTokenProvider(
                "dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjZfZm9yX3Rlc3Rpbmc=",
                -1000L,
                604_800_000L
        );
        String expiredAccess = expiredProvider.generateToken(
                student.getId().toString(), student.getEmail(), student.getRole().name());
        mockMvc.perform(get("/api/users/me")
                        .header("Authorization", "Bearer " + expiredAccess))
                .andExpect(status().isUnauthorized());

        // 4. Refresh token xoay vòng cấp accessToken mới + refreshToken mới
        MvcResult refreshResult = mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", initialRefresh))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode refreshJson = objectMapper.readTree(refreshResult.getResponse().getContentAsString());
        String rotatedRefresh = refreshJson.get("refreshToken").asText();
        assertThat(rotatedRefresh).isNotEqualTo(initialRefresh);

        // 5. Refresh token cũ đã bị thu hồi nên không dùng lại được (401)
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", initialRefresh))))
                .andExpect(status().isUnauthorized());

        // 6. Logout thu hồi refresh token mới
        mockMvc.perform(post("/api/auth/logout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", rotatedRefresh))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", rotatedRefresh))))
                .andExpect(status().isUnauthorized());
    }
}
