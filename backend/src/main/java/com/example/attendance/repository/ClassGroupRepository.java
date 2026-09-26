package com.example.attendance.repository;

import com.example.attendance.entity.ClassGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassGroupRepository extends JpaRepository<ClassGroup, String> {
    List<ClassGroup> findByLecturerId(String lecturerId);
    List<ClassGroup> findByCourseId(String courseId);
    Optional<ClassGroup> findByName(String name);
}

