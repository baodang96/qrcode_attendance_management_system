package com.example.attendance.gateway.controller;

import com.example.attendance.common.dto.ApiErrorResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ServerWebExchange;

/**
 * Graceful fallback responses triggered by Resilience4j Circuit Breaker
 * when downstream satellite services are temporarily unavailable.
 */
@RestController
@RequestMapping("/fallback")
public class FallbackController {

    @RequestMapping("/ai")
    public ResponseEntity<ApiErrorResponse> aiFallback(ServerWebExchange exchange) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiErrorResponse.of(
                        HttpStatus.SERVICE_UNAVAILABLE.value(),
                        "Service Unavailable",
                        "Trợ lý AI tạm thời không khả dụng. Các chức năng điểm danh cốt lõi vẫn hoạt động bình thường.",
                        exchange.getRequest().getURI().getPath()
                ));
    }

    @RequestMapping("/notifications")
    public ResponseEntity<ApiErrorResponse> notificationsFallback(ServerWebExchange exchange) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiErrorResponse.of(
                        HttpStatus.SERVICE_UNAVAILABLE.value(),
                        "Service Unavailable",
                        "Dịch vụ thông báo tạm thời không khả dụng. Vui lòng thử lại sau ít phút.",
                        exchange.getRequest().getURI().getPath()
                ));
    }

    @RequestMapping("/messages")
    public ResponseEntity<ApiErrorResponse> messagesFallback(ServerWebExchange exchange) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiErrorResponse.of(
                        HttpStatus.SERVICE_UNAVAILABLE.value(),
                        "Service Unavailable",
                        "Dịch vụ nhắn tin tạm thời không khả dụng. Các chức năng điểm danh cốt lõi vẫn hoạt động bình thường.",
                        exchange.getRequest().getURI().getPath()
                ));
    }
}
