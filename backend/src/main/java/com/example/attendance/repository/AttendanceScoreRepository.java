package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceScoreRepository extends JpaRepository<AttendanceScore, Long> {
    List<AttendanceScore> findBySessionId(Long sessionId);
    Optional<AttendanceScore> findBySessionIdAndStudentId(Long sessionId, Long studentId);
    List<AttendanceScore> findByStudentId(Long studentId);
    void deleteBySessionId(Long sessionId);

    @Query("SELECT s FROM AttendanceScore s WHERE s.session.course.id = :courseId")
    List<AttendanceScore> findBySession_Course_Id(@Param("courseId") Long courseId);

    @Query("SELECT s FROM AttendanceScore s WHERE s.student.id = :studentId AND s.session.course.id = :courseId")
    List<AttendanceScore> findByStudentIdAndSession_Course_Id(@Param("studentId") Long studentId, @Param("courseId") Long courseId);

    // Compatibility aliases
    @Query("SELECT s FROM AttendanceScore s WHERE s.session.course.id = :classGroupId")
    List<AttendanceScore> findBySession_ClassGroup_Id(@Param("classGroupId") Long classGroupId);

    @Query("SELECT s FROM AttendanceScore s WHERE s.student.id = :studentId AND s.session.course.id = :classGroupId")
    List<AttendanceScore> findByStudentIdAndSession_ClassGroup_Id(@Param("studentId") Long studentId, @Param("classGroupId") Long classGroupId);
}
