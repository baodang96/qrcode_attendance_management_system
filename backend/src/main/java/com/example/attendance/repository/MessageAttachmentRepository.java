package com.example.attendance.repository;

import com.example.attendance.entity.MessageAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn tệp đính kèm tin nhắn (message_attachments).
 */
@Repository
public interface MessageAttachmentRepository extends JpaRepository<MessageAttachment, Long> {

    List<MessageAttachment> findByMessageIdInOrderByDisplayOrderAscIdAsc(Collection<Long> messageIds);

    @Query("SELECT a FROM MessageAttachment a " +
           "JOIN FETCH a.message m " +
           "JOIN FETCH m.conversation c " +
           "JOIN FETCH c.student " +
           "JOIN FETCH c.lecturer " +
           "WHERE a.id = :attachmentId")
    Optional<MessageAttachment> findByIdWithConversation(@Param("attachmentId") Long attachmentId);
}
