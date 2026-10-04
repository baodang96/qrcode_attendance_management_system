package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScoreConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AttendanceScoreConfigRepository extends JpaRepository<AttendanceScoreConfig, String> {
    Optional<AttendanceScoreConfig> findByClassGroupId(String classGroupId);
    boolean existsByClassGroupId(String classGroupId);
}
