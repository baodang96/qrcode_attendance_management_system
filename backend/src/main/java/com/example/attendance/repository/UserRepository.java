package com.example.attendance.repository;

import com.example.attendance.entity.User;
import com.example.attendance.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    Optional<User> findByStudentCode(String studentCode);
    boolean existsByStudentCode(String studentCode);
    List<User> findByRole(Role role);
    List<User> findByClassGroupId(Long classGroupId);
}
