package com.example.attendance.repository;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, String> {
    List<ClassSession> findByClassGroupId(String classGroupId);
    List<ClassSession> findByClassGroupIdOrderByStartedAtDesc(String classGroupId);
    List<ClassSession> findByLecturerId(String lecturerId);
    List<ClassSession> findByLecturerIdOrderByStartedAtDesc(String lecturerId);
    List<ClassSession> findAllByOrderByStartedAtDesc();
    List<ClassSession> findByStatus(SessionStatus status);
    Optional<ClassSession> findByQrToken(String qrToken);
}
