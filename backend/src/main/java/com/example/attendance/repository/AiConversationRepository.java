package com.example.attendance.repository;

import com.example.attendance.entity.AiConversation;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiConversationRepository extends JpaRepository<AiConversation, Long> {
  Page<AiConversation> findByUserIdOrderByUpdatedAtDesc(Long userId, Pageable pageable);

  Optional<AiConversation> findByIdAndUserId(Long id, Long userId);
}
