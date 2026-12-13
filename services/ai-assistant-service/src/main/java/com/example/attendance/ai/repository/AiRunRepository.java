package com.example.attendance.ai.repository;

import com.example.attendance.ai.entity.AiRun;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AiRunRepository extends JpaRepository<AiRun, UUID> {
    Optional<AiRun> findByIdAndConversationUserId(UUID id, Long userId);
    Optional<AiRun> findByUserMessageId(Long userMessageId);
    void deleteByConversationId(Long conversationId);
}
