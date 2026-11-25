package com.example.attendance.repository;

import com.example.attendance.entity.AiRun;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiRunRepository extends JpaRepository<AiRun, UUID> {
  Optional<AiRun> findByIdAndConversationUserId(UUID id, Long userId);

  Optional<AiRun> findByUserMessageId(Long messageId);

  void deleteByConversationId(Long conversationId);
}
