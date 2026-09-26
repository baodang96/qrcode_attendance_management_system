package com.example.attendance.repository;

import com.example.attendance.entity.StudentEnrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, String> {
    List<StudentEnrollment> findByClassGroupId(String classGroupId);
    List<StudentEnrollment> findByStudentId(String studentId);
    Optional<StudentEnrollment> findByClassGroupIdAndStudentId(String classGroupId, String studentId);
    boolean existsByClassGroupIdAndStudentId(String classGroupId, String studentId);
    void deleteByClassGroupIdAndStudentId(String classGroupId, String studentId);
}

