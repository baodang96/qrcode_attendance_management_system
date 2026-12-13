package com.example.attendance.ai.controller;

import com.example.attendance.ai.dto.AiConversationDtos.*;
import com.example.attendance.ai.service.AiConversationService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/ai")
public class AiConversationController {

    private final AiConversationService service;

    public AiConversationController(AiConversationService service) {
        this.service = service;
    }

    @PostMapping("/conversations")
    public ResponseEntity<ConversationSummary> create(
            Authentication a, @Valid @RequestBody(required = false) CreateConversationRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.create(a.getName(), body == null ? new CreateConversationRequest(null) : body));
    }

    @GetMapping("/conversations")
    public Page<ConversationSummary> list(
            Authentication a,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return service.list(a.getName(), page, size);
    }

    @GetMapping("/conversations/{id}")
    public ConversationDetail detail(Authentication a, @PathVariable Long id) {
        return service.detail(a.getName(), id);
    }

    @PatchMapping("/conversations/{id}")
    public ConversationSummary update(
            Authentication a, @PathVariable Long id, @Valid @RequestBody UpdateConversationRequest body) {
        return service.update(a.getName(), id, body);
    }

    @DeleteMapping("/conversations/{id}")
    public ResponseEntity<Void> delete(Authentication a, @PathVariable Long id) {
        service.delete(a.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/conversations/{id}/messages")
    public ResponseEntity<AcceptedMessage> send(
            Authentication a, @PathVariable Long id, @Valid @RequestBody SendMessageRequest body) {
        return ResponseEntity.accepted().body(service.send(a.getName(), id, body));
    }

    @GetMapping("/runs/{id}")
    public RunResponse run(Authentication a, @PathVariable UUID id) {
        return service.run(a.getName(), id);
    }

    @PostMapping("/runs/{id}/retry")
    public ResponseEntity<RunResponse> retry(Authentication a, @PathVariable UUID id) {
        return ResponseEntity.accepted().body(service.retry(a.getName(), id));
    }

    @PostMapping("/runs/{id}/cancel")
    public RunResponse cancel(Authentication a, @PathVariable UUID id) {
        return service.cancel(a.getName(), id);
    }
}
