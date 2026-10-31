package com.example.attendance.repository;

import com.example.attendance.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByCourseIdAndStudentId(Long courseId, Long studentId);

    List<Conversation> findByStudentIdOrderByUpdatedAtDesc(Long studentId);

    List<Conversation> findByLecturerIdOrderByUpdatedAtDesc(Long lecturerId);

    @Query("SELECT c FROM Conversation c WHERE c.student.id = :userId OR c.lecturer.id = :userId ORDER BY c.updatedAt DESC")
    List<Conversation> findAllByUserId(@Param("userId") Long userId);

    List<Conversation> findByCourseId(Long courseId);
}
