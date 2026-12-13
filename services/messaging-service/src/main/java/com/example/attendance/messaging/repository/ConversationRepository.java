package com.example.attendance.messaging.repository;

import com.example.attendance.messaging.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {
    Optional<Conversation> findByCourseIdAndStudentId(Long courseId, Long studentId);

    @Query("SELECT c FROM Conversation c WHERE c.studentId = :userId OR c.lecturerId = :userId ORDER BY c.updatedAt DESC")
    List<Conversation> findByParticipantOrderByUpdatedAtDesc(@Param("userId") Long userId);
}
