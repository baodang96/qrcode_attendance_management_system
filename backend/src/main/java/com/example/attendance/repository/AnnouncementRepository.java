package com.example.attendance.repository;

import com.example.attendance.entity.Announcement;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    List<Announcement> findBySenderIdOrderByCreatedAtDesc(Long senderId);

    @Query("SELECT DISTINCT a FROM Announcement a " +
           "JOIN a.courses ac " +
           "JOIN StudentEnrollment se ON se.course.id = ac.course.id " +
           "WHERE se.student.id = :studentId " +
           "ORDER BY a.createdAt DESC")
    List<Announcement> findAnnouncementsForStudent(@Param("studentId") Long studentId, Pageable pageable);

    @Query("SELECT DISTINCT a FROM Announcement a " +
           "JOIN a.courses ac " +
           "WHERE ac.course.id = :courseId " +
           "ORDER BY a.createdAt DESC")
    List<Announcement> findByCourseId(@Param("courseId") Long courseId);
}
