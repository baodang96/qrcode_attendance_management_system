package com.example.attendance.gateway.config;

import com.example.attendance.common.security.JwtTokenVerifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class GatewaySecurityConfig {

    @Bean
    public JwtTokenVerifier jwtTokenVerifier(@Value("${app.jwt.secret}") String jwtSecret) {
        return new JwtTokenVerifier(jwtSecret);
    }
}
