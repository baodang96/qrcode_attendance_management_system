package com.example.attendance.repository;

import com.example.attendance.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SubjectRepository extends JpaRepository<Subject, String> {
    Optional<Subject> findByCode(String code);
    Optional<Subject> findByName(String name);
    List<Subject> findByDepartmentId(String departmentId);
    boolean existsByCode(String code);
}
