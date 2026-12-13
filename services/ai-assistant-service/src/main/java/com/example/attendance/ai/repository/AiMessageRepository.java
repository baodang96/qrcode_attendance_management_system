package com.example.attendance.ai.repository;

import com.example.attendance.ai.entity.AiMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiMessageRepository extends JpaRepository<AiMessage, Long> {
    List<AiMessage> findByConversationIdOrderByCreatedAtAsc(Long conversationId);
    List<AiMessage> findByConversationIdAndStatusOrderByCreatedAtDesc(
            Long conversationId, AiMessage.Status status, Pageable pageable);
    Optional<AiMessage> findByConversationIdAndClientMessageId(Long conversationId, UUID clientMessageId);
    void deleteByConversationId(Long conversationId);
}
