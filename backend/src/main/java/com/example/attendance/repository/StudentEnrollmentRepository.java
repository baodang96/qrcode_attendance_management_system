package com.example.attendance.repository;

import com.example.attendance.entity.StudentEnrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, Long> {
    List<StudentEnrollment> findByCourseId(Long courseId);
    long countByCourseId(Long courseId);
    List<StudentEnrollment> findByStudentId(Long studentId);
    Optional<StudentEnrollment> findByCourseIdAndStudentId(Long courseId, Long studentId);
    boolean existsByCourseIdAndStudentId(Long courseId, Long studentId);
    void deleteByCourseIdAndStudentId(Long courseId, Long studentId);

    // Aliases for backward compatibility
    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId")
    List<StudentEnrollment> findByClassGroupId(@Param("classGroupId") Long classGroupId);

    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    Optional<StudentEnrollment> findByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);

    @Query("SELECT COUNT(e) > 0 FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    boolean existsByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);

    @Modifying
    @Query("DELETE FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    void deleteByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);
}
