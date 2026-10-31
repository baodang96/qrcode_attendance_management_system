package com.example.attendance.repository;

import com.example.attendance.entity.AnnouncementCourse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AnnouncementCourseRepository extends JpaRepository<AnnouncementCourse, Long> {
    List<AnnouncementCourse> findByAnnouncementId(Long announcementId);
    List<AnnouncementCourse> findByCourseId(Long courseId);
    List<AnnouncementCourse> findByCourseIdIn(List<Long> courseIds);
}
