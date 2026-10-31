package com.example.attendance.repository;

import com.example.attendance.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByLecturerId(Long lecturerId);
    List<Course> findBySemesterId(Long semesterId);
    List<Course> findBySubjectId(Long subjectId);
    long countBySubjectId(Long subjectId);
    boolean existsByCode(String code);
    Optional<Course> findBySemesterIdAndSubjectIdAndName(Long semesterId, Long subjectId, String name);
    boolean existsBySemesterIdAndSubjectIdAndName(Long semesterId, Long subjectId, String name);
    Optional<Course> findByName(String name);
}
