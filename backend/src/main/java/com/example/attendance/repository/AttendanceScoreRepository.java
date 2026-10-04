package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceScoreRepository extends JpaRepository<AttendanceScore, String> {
    List<AttendanceScore> findBySessionId(String sessionId);
    Optional<AttendanceScore> findBySessionIdAndStudentId(String sessionId, String studentId);
    List<AttendanceScore> findBySession_ClassGroup_Id(String classGroupId);
    List<AttendanceScore> findByStudentIdAndSession_ClassGroup_Id(String studentId, String classGroupId);
    List<AttendanceScore> findByStudentId(String studentId);
    void deleteBySessionId(String sessionId);
}
