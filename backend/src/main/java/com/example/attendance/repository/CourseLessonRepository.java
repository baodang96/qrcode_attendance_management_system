package com.example.attendance.repository;

import com.example.attendance.entity.CourseLesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Repository
public interface CourseLessonRepository extends JpaRepository<CourseLesson, Long> {
    List<CourseLesson> findByCourseIdOrderByLessonOrderAsc(Long courseId);
    List<CourseLesson> findByCourseIdOrderByLessonDateAscStartPeriodAsc(Long courseId);
    List<CourseLesson> findByCourseIdAndLessonDateOrderByStartPeriodAsc(Long courseId, LocalDate lessonDate);
    List<CourseLesson> findByCourseIdInOrderByLessonDateAscStartPeriodAsc(Collection<Long> courseIds);
    List<CourseLesson> findByCourseIdInAndLessonDateBetweenOrderByLessonDateAscStartPeriodAsc(Collection<Long> courseIds, LocalDate startDate, LocalDate endDate);
    long countByCourseId(Long courseId);
    void deleteByCourseId(Long courseId);
}
