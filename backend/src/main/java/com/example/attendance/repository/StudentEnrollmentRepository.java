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
public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, String> {
    List<StudentEnrollment> findByCourseId(String courseId);
    List<StudentEnrollment> findByStudentId(String studentId);
    Optional<StudentEnrollment> findByCourseIdAndStudentId(String courseId, String studentId);
    boolean existsByCourseIdAndStudentId(String courseId, String studentId);
    void deleteByCourseIdAndStudentId(String courseId, String studentId);

    // Aliases for backward compatibility
    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId")
    List<StudentEnrollment> findByClassGroupId(@Param("classGroupId") String classGroupId);

    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    Optional<StudentEnrollment> findByClassGroupIdAndStudentId(@Param("classGroupId") String classGroupId, @Param("studentId") String studentId);

    @Query("SELECT COUNT(e) > 0 FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    boolean existsByClassGroupIdAndStudentId(@Param("classGroupId") String classGroupId, @Param("studentId") String studentId);

    @Modifying
    @Query("DELETE FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    void deleteByClassGroupIdAndStudentId(@Param("classGroupId") String classGroupId, @Param("studentId") String studentId);
}
