package com.example.attendance.repository;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, Long> {
    List<ClassSession> findByCourseId(Long courseId);
    List<ClassSession> findByCourseIdIn(Collection<Long> courseIds);
    List<ClassSession> findByCourseIdOrderByStartedAtAsc(Long courseId);
    List<ClassSession> findByCourseIdOrderByStartedAtDesc(Long courseId);
    List<ClassSession> findByLecturerId(Long lecturerId);
    List<ClassSession> findByLecturerIdOrderByStartedAtDesc(Long lecturerId);
    List<ClassSession> findAllByOrderByStartedAtDesc();
    List<ClassSession> findByStatus(SessionStatus status);
    Optional<ClassSession> findByQrToken(String qrToken);
    boolean existsByLessonId(Long lessonId);
    Optional<ClassSession> findByLessonId(Long lessonId);

    // Compatibility aliases
    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId")
    List<ClassSession> findByClassGroupId(@Param("classGroupId") Long classGroupId);

    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId ORDER BY s.startedAt ASC")
    List<ClassSession> findByClassGroupIdOrderByStartedAtAsc(@Param("classGroupId") Long classGroupId);

    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId ORDER BY s.startedAt DESC")
    List<ClassSession> findByClassGroupIdOrderByStartedAtDesc(@Param("classGroupId") Long classGroupId);
}
