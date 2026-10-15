package com.example.attendance.repository;

import com.example.attendance.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CourseRepository extends JpaRepository<Course, String> {
    List<Course> findByLecturerId(String lecturerId);
    List<Course> findBySemesterId(Long semesterId);
    List<Course> findBySubjectId(String subjectId);
    long countBySubjectId(String subjectId);
    boolean existsByCode(String code);
    Optional<Course> findBySemesterIdAndSubjectIdAndName(Long semesterId, String subjectId, String name);
    boolean existsBySemesterIdAndSubjectIdAndName(Long semesterId, String subjectId, String name);
    Optional<Course> findByName(String name);
}
