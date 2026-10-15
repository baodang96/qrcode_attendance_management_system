package com.example.attendance.repository;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, String> {
    List<ClassSession> findByCourseId(String courseId);
    List<ClassSession> findByCourseIdOrderByStartedAtDesc(String courseId);
    List<ClassSession> findByLecturerId(String lecturerId);
    List<ClassSession> findByLecturerIdOrderByStartedAtDesc(String lecturerId);
    List<ClassSession> findAllByOrderByStartedAtDesc();
    List<ClassSession> findByStatus(SessionStatus status);
    Optional<ClassSession> findByQrToken(String qrToken);

    // Compatibility aliases
    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId")
    List<ClassSession> findByClassGroupId(@Param("classGroupId") String classGroupId);

    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId ORDER BY s.startedAt DESC")
    List<ClassSession> findByClassGroupIdOrderByStartedAtDesc(@Param("classGroupId") String classGroupId);
}
