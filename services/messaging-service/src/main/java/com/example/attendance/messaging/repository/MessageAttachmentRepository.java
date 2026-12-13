package com.example.attendance.messaging.repository;

import com.example.attendance.messaging.entity.MessageAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface MessageAttachmentRepository extends JpaRepository<MessageAttachment, Long> {
    List<MessageAttachment> findByMessageIdOrderByDisplayOrderAsc(Long messageId);
    List<MessageAttachment> findByMessageIdInOrderByDisplayOrderAsc(Collection<Long> messageIds);
}
