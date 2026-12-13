package com.example.attendance.ai.service;

import com.example.attendance.ai.dto.AiConversationDtos.*;
import com.example.attendance.ai.entity.AiConversation;
import com.example.attendance.ai.entity.AiMessage;
import com.example.attendance.ai.entity.AiRun;
import com.example.attendance.ai.repository.AiConversationRepository;
import com.example.attendance.ai.repository.AiMessageRepository;
import com.example.attendance.ai.repository.AiRunRepository;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.Executor;

@Service
public class AiConversationService {

    private final AiConversationRepository conversations;
    private final AiMessageRepository messages;
    private final AiRunRepository runs;
    private final AiRunWorker worker;
    private final Executor executor;

    public AiConversationService(
            AiConversationRepository conversations,
            AiMessageRepository messages,
            AiRunRepository runs,
            AiRunWorker worker,
            @Qualifier("aiTaskExecutor") Executor executor) {
        this.conversations = conversations;
        this.messages = messages;
        this.runs = runs;
        this.worker = worker;
        this.executor = executor;
    }

    @Transactional
    public ConversationSummary create(String principal, CreateConversationRequest request) {
        AiConversation c = new AiConversation();
        c.setUserId(userId(principal));
        c.setTitle(cleanTitle(request.title(), "Cuộc trò chuyện mới"));
        return summary(conversations.save(c));
    }

    @Transactional(readOnly = true)
    public Page<ConversationSummary> list(String principal, int page, int size) {
        return conversations
                .findByUserIdOrderByUpdatedAtDesc(
                        userId(principal), PageRequest.of(page, Math.min(Math.max(size, 1), 50)))
                .map(this::summary);
    }

    @Transactional(readOnly = true)
    public ConversationDetail detail(String principal, Long id) {
        AiConversation c = owned(id, userId(principal));
        return new ConversationDetail(
                c.getId(),
                c.getTitle(),
                c.getStatus(),
                c.getCreatedAt(),
                c.getUpdatedAt(),
                messages.findByConversationIdOrderByCreatedAtAsc(id).stream().map(this::message).toList());
    }

    @Transactional
    public ConversationSummary update(String principal, Long id, UpdateConversationRequest request) {
        AiConversation c = owned(id, userId(principal));
        if (request.title() != null) c.setTitle(cleanTitle(request.title(), c.getTitle()));
        if (request.status() != null) c.setStatus(request.status());
        return summary(conversations.save(c));
    }

    @Transactional
    public void delete(String principal, Long id) {
        AiConversation conversation = owned(id, userId(principal));
        runs.deleteByConversationId(id);
        messages.deleteByConversationId(id);
        conversations.delete(conversation);
    }

    @Transactional
    public AcceptedMessage send(String principal, Long id, SendMessageRequest request) {
        AiConversation c = owned(id, userId(principal));
        var duplicate = messages.findByConversationIdAndClientMessageId(id, request.clientMessageId());
        if (duplicate.isPresent()) {
            AiRun run = runs.findByUserMessageId(duplicate.get().getId()).orElseThrow();
            return new AcceptedMessage(duplicate.get().getId(), run.getId(), run.getStatus());
        }

        AiMessage userMessage = new AiMessage();
        userMessage.setConversation(c);
        userMessage.setRole(AiMessage.Role.USER);
        userMessage.setContent(request.content().trim());
        userMessage.setClientMessageId(request.clientMessageId());
        messages.save(userMessage);

        if ("Cuộc trò chuyện mới".equals(c.getTitle())) {
            c.setTitle(cleanTitle(request.content(), c.getTitle()));
        }
        conversations.save(c);

        AiRun run = new AiRun();
        run.setConversation(c);
        run.setUserMessage(userMessage);
        runs.save(run);

        afterCommit(() -> executor.execute(() -> worker.process(run.getId())));
        return new AcceptedMessage(userMessage.getId(), run.getId(), run.getStatus());
    }

    @Transactional(readOnly = true)
    public RunResponse run(String principal, UUID id) {
        return runResponse(ownedRun(id, userId(principal)));
    }

    @Transactional
    public RunResponse retry(String principal, UUID id) {
        AiRun run = ownedRun(id, userId(principal));
        if (run.getStatus() != AiRun.Status.FAILED) {
            throw new IllegalStateException("Chỉ có thể thử lại lượt xử lý thất bại");
        }
        run.setStatus(AiRun.Status.QUEUED);
        run.setErrorCode(null);
        run.setErrorMessage(null);
        runs.save(run);
        afterCommit(() -> executor.execute(() -> worker.process(id)));
        return runResponse(run);
    }

    @Transactional
    public RunResponse cancel(String principal, UUID id) {
        AiRun run = ownedRun(id, userId(principal));
        if (run.getStatus() != AiRun.Status.QUEUED && run.getStatus() != AiRun.Status.RUNNING) {
            throw new IllegalStateException("Lượt xử lý đã kết thúc");
        }
        run.setStatus(AiRun.Status.CANCELLED);
        run.setFinishedAt(Instant.now());
        return runResponse(runs.save(run));
    }

    private void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            action.run();
                        }
                    });
        } else {
            action.run();
        }
    }

    private AiConversation owned(Long id, Long uid) {
        return conversations.findByIdAndUserId(id, uid)
                .orElseThrow(() -> new AccessDeniedException("Bạn không có quyền truy cập hội thoại này"));
    }

    private AiRun ownedRun(UUID id, Long uid) {
        return runs.findByIdAndConversationUserId(id, uid)
                .orElseThrow(() -> new AccessDeniedException("Bạn không có quyền truy cập lượt xử lý này"));
    }

    private Long userId(String value) {
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("ID người dùng không hợp lệ");
        }
    }

    private String cleanTitle(String value, String fallback) {
        if (value == null || value.isBlank()) return fallback;
        String v = value.trim();
        return v.length() <= 200 ? v : v.substring(0, 200);
    }

    private ConversationSummary summary(AiConversation c) {
        return new ConversationSummary(
                c.getId(), c.getTitle(), c.getStatus(), c.getCreatedAt(), c.getUpdatedAt());
    }

    private MessageResponse message(AiMessage m) {
        return new MessageResponse(
                m.getId(), m.getRole(), m.getContent(), m.getStatus(), m.getCreatedAt());
    }

    private RunResponse runResponse(AiRun r) {
        return new RunResponse(
                r.getId(),
                r.getStatus(),
                r.getAssistantMessage() == null ? null : message(r.getAssistantMessage()),
                r.getErrorCode(),
                r.getErrorMessage(),
                r.getAttemptCount(),
                r.getCreatedAt(),
                r.getFinishedAt());
    }
}
