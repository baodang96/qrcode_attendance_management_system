package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScoreConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AttendanceScoreConfigRepository extends JpaRepository<AttendanceScoreConfig, String> {
    Optional<AttendanceScoreConfig> findByCourseId(String courseId);
    boolean existsByCourseId(String courseId);

    // Compatibility aliases
    @Query("SELECT c FROM AttendanceScoreConfig c WHERE c.course.id = :classGroupId")
    Optional<AttendanceScoreConfig> findByClassGroupId(@Param("classGroupId") String classGroupId);

    @Query("SELECT COUNT(c) > 0 FROM AttendanceScoreConfig c WHERE c.course.id = :classGroupId")
    boolean existsByClassGroupId(@Param("classGroupId") String classGroupId);
}
