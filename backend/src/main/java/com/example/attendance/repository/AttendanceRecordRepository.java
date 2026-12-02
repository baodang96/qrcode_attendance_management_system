package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceRecord;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {
  List<AttendanceRecord> findBySessionId(Long sessionId);

  List<AttendanceRecord> findBySessionIdOrderByScannedAtDesc(Long sessionId);

  Optional<AttendanceRecord> findBySessionIdAndStudentId(Long sessionId, Long studentId);

  boolean existsBySessionIdAndStudentId(Long sessionId, Long studentId);

  Optional<AttendanceRecord> findFirstBySessionIdAndDeviceId(Long sessionId, String deviceId);

  List<AttendanceRecord> findByStudentId(Long studentId);

  List<AttendanceRecord> findByStudentIdOrderByScannedAtDesc(Long studentId);

  @Query(
      "SELECT a FROM AttendanceRecord a WHERE a.student.id = :studentId AND a.session.course.id ="
          + " :courseId")
  List<AttendanceRecord> findByStudentIdAndCourseId(
      @Param("studentId") Long studentId, @Param("courseId") Long courseId);

  @Query(
      "SELECT COUNT(a) FROM AttendanceRecord a WHERE a.session.id = :sessionId AND"
          + " (a.verificationStatus = 'VERIFIED' OR a.verificationStatus = 'LATE')")
  long countVerifiedBySessionId(@Param("sessionId") Long sessionId);

  @Query(
      "SELECT COUNT(a) FROM AttendanceRecord a WHERE a.student.id = :studentId AND"
          + " a.session.course.id = :classGroupId AND (a.verificationStatus = 'VERIFIED' OR"
          + " a.verificationStatus = 'EXCUSED' OR a.verificationStatus = 'LATE')")
  long countVerifiedByStudentIdAndClassGroupId(
      @Param("studentId") Long studentId, @Param("classGroupId") Long classGroupId);
}
