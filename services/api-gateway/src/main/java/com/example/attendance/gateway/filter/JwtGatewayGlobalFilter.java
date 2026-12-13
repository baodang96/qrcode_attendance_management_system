package com.example.attendance.gateway.filter;

import com.example.attendance.common.dto.ApiErrorResponse;
import com.example.attendance.common.security.InternalAuthConstants;
import com.example.attendance.common.security.JwtTokenVerifier;
import com.example.attendance.common.security.JwtUserPrincipal;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Edge security filter for API Gateway:
 * 1. Blocks external access to /internal/** (403 Forbidden).
 * 2. Strips client-spoofed internal auth headers.
 * 3. Validates HS256 JWT for protected /api/** routes (401 Unauthorized on invalid/missing token).
 * 4. Forwards verified user identity headers alongside the original Bearer token (defense-in-depth).
 */
@Component
public class JwtGatewayGlobalFilter implements GlobalFilter, Ordered {

    private final JwtTokenVerifier jwtTokenVerifier;
    private final ObjectMapper objectMapper;

    public JwtGatewayGlobalFilter(JwtTokenVerifier jwtTokenVerifier, ObjectMapper objectMapper) {
        this.jwtTokenVerifier = jwtTokenVerifier;
        this.objectMapper = objectMapper;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // 1. Strictly block any external request targeting internal service-to-service endpoints
        if (path.startsWith("/internal/") || path.equals("/internal")) {
            return writeError(exchange, HttpStatus.FORBIDDEN, "Access to internal endpoints is forbidden");
        }

        // 2. Always strip spoofable internal/user headers sent by external clients
        ServerHttpRequest.Builder sanitizedBuilder = request.mutate()
                .headers(headers -> {
                    headers.remove(InternalAuthConstants.INTERNAL_API_KEY_HEADER);
                    headers.remove(InternalAuthConstants.USER_ID_HEADER);
                    headers.remove(InternalAuthConstants.USER_EMAIL_HEADER);
                    headers.remove(InternalAuthConstants.USER_ROLE_HEADER);
                });

        // 3. Allow CORS preflight and public endpoints without JWT verification
        if (isPublicEndpoint(request.getMethod(), path)) {
            return chain.filter(exchange.mutate().request(sanitizedBuilder.build()).build());
        }

        // 4. Verify JWT at the gateway edge
        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        String token = JwtTokenVerifier.extractBearerToken(authHeader);
        Optional<JwtUserPrincipal> principalOpt = jwtTokenVerifier.parse(token);

        if (principalOpt.isEmpty()) {
            return writeError(exchange, HttpStatus.UNAUTHORIZED, "Missing or invalid JWT token");
        }

        JwtUserPrincipal principal = principalOpt.get();
        ServerHttpRequest mutatedRequest = sanitizedBuilder
                .header(InternalAuthConstants.USER_ID_HEADER, principal.userId())
                .header(InternalAuthConstants.USER_EMAIL_HEADER, principal.email() != null ? principal.email() : "")
                .header(InternalAuthConstants.USER_ROLE_HEADER, principal.role() != null ? principal.role() : "")
                .build();

        return chain.filter(exchange.mutate().request(mutatedRequest).build());
    }

    private boolean isPublicEndpoint(HttpMethod method, String path) {
        if (HttpMethod.OPTIONS.equals(method)) {
            return true;
        }
        return path.startsWith("/api/auth/")
                || path.equals("/api/auth")
                || path.startsWith("/ws/")
                || path.equals("/ws")
                || path.startsWith("/actuator/")
                || path.startsWith("/fallback/");
    }

    private Mono<Void> writeError(ServerWebExchange exchange, HttpStatus status, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);

        ApiErrorResponse errorBody = ApiErrorResponse.of(
                status.value(),
                status.getReasonPhrase(),
                message,
                exchange.getRequest().getURI().getPath()
        );

        byte[] bytes;
        try {
            bytes = objectMapper.writeValueAsBytes(errorBody);
        } catch (JsonProcessingException e) {
            bytes = ("{\"status\":" + status.value() + ",\"message\":\"" + message + "\"}")
                    .getBytes(StandardCharsets.UTF_8);
        }

        DataBuffer buffer = response.bufferFactory().wrap(bytes);
        return response.writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
