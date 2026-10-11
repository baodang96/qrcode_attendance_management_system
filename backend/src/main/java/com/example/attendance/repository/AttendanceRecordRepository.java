package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, String> {
    List<AttendanceRecord> findBySessionId(String sessionId);
    List<AttendanceRecord> findBySessionIdOrderByScannedAtDesc(String sessionId);
    Optional<AttendanceRecord> findBySessionIdAndStudentId(String sessionId, String studentId);
    boolean existsBySessionIdAndStudentId(String sessionId, String studentId);
    List<AttendanceRecord> findByStudentId(String studentId);
    List<AttendanceRecord> findByStudentIdOrderByScannedAtDesc(String studentId);

    @Query("SELECT COUNT(a) FROM AttendanceRecord a WHERE a.session.id = :sessionId AND a.verificationStatus = 'VERIFIED'")
    long countVerifiedBySessionId(@Param("sessionId") String sessionId);

    @Query("SELECT COUNT(a) FROM AttendanceRecord a WHERE a.student.id = :studentId AND a.session.classGroup.id = :classGroupId AND (a.verificationStatus = 'VERIFIED' OR a.verificationStatus = 'EXCUSED')")
    long countVerifiedByStudentIdAndClassGroupId(@Param("studentId") String studentId, @Param("classGroupId") String classGroupId);
}
