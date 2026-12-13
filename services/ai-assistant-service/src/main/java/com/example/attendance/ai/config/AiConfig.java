package com.example.attendance.ai.config;

import com.example.attendance.common.security.JwtTokenVerifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

@Configuration
public class AiConfig {

    @Bean(name = "aiTaskExecutor")
    public Executor aiTaskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("ai-run-");
        executor.initialize();
        return executor;
    }

    @Bean
    public JwtTokenVerifier jwtTokenVerifier(@Value("${app.jwt.secret}") String jwtSecret) {
        return new JwtTokenVerifier(jwtSecret);
    }
}
