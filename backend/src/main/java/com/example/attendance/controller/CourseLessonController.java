package com.example.attendance.controller;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.service.CourseLessonService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CourseLessonController {

    private final CourseLessonService courseLessonService;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository enrollmentRepository;

    public CourseLessonController(CourseLessonService courseLessonService,
                                  CourseRepository courseRepository,
                                  StudentEnrollmentRepository enrollmentRepository) {
        this.courseLessonService = courseLessonService;
        this.courseRepository = courseRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    @GetMapping("/study-periods")
    public ResponseEntity<List<StudyPeriod>> getStudyPeriods() {
        return ResponseEntity.ok(courseLessonService.getAllStudyPeriods());
    }

    @GetMapping("/schedule")
    public ResponseEntity<List<CourseLessonDto>> getMySchedule(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(required = false) Long courseId,
            Authentication authentication) {
        if (authentication == null) {
            throw new AccessDeniedException("Vui lòng đăng nhập để xem lịch học.");
        }
        Long userId;
        try {
            userId = Long.parseLong(authentication.getName().trim());
        } catch (NumberFormatException e) {
            throw new AccessDeniedException("Không xác định được tài khoản truy cập.");
        }
        String role = authentication.getAuthorities().stream()
                .map(a -> a.getAuthority())
                .findFirst()
                .orElse("");
        return ResponseEntity.ok(courseLessonService.getScheduleForUser(userId, role, from, to, courseId));
    }

    @GetMapping({"/courses/{courseId}/lessons", "/class-groups/{courseId}/lessons"})
    public ResponseEntity<List<CourseLessonDto>> getCourseLessons(
            @PathVariable Long courseId,
            Authentication authentication) {
        verifyCourseAccess(courseId, authentication, true);
        return ResponseEntity.ok(courseLessonService.getLessonsForCourse(courseId));
    }

    @GetMapping({"/courses/{courseId}/current-lesson", "/class-groups/{courseId}/current-lesson"})
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<Map<String, Object>> getCurrentLessonStatus(
            @PathVariable Long courseId,
            Authentication authentication) {
        verifyCourseAccess(courseId, authentication, false);
        return ResponseEntity.ok(courseLessonService.getCurrentLessonStatus(courseId));
    }

    @PutMapping({"/admin/courses/{courseId}/lessons/{lessonId}", "/admin/class-groups/{courseId}/lessons/{lessonId}"})
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<CourseLessonDto>> updateLessonSchedule(
            @PathVariable Long courseId,
            @PathVariable Long lessonId,
            @RequestBody Map<String, Object> body) {
        Object dateObj = body.get("lessonDate");
        Object startPeriodObj = body.get("startPeriod");

        if (dateObj == null || dateObj.toString().isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn ngày học mới!");
        }
        if (startPeriodObj == null || startPeriodObj.toString().isBlank()) {
            throw new IllegalArgumentException("Vui lòng chọn tiết bắt đầu mới!");
        }

        LocalDate newDate = LocalDate.parse(dateObj.toString().trim());
        int newStartPeriod = Integer.parseInt(startPeriodObj.toString().trim());

        List<CourseLessonDto> updated = courseLessonService.updateLessonSchedule(courseId, lessonId, newDate, newStartPeriod);
        return ResponseEntity.ok(updated);
    }

    private void verifyCourseAccess(Long courseId, Authentication authentication, boolean allowEnrolledStudent) {
        if (authentication == null) return;
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) return;

        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        Long userId;
        try {
            userId = Long.parseLong(authentication.getName().trim());
        } catch (NumberFormatException e) {
            throw new AccessDeniedException("Không xác định được tài khoản truy cập.");
        }

        boolean isLecturer = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_LECTURER"));
        if (isLecturer) {
            if (course.getLecturer() == null || !course.getLecturer().getId().equals(userId)) {
                throw new AccessDeniedException("Bạn không phải giảng viên phụ trách lớp học phần này!");
            }
            return;
        }

        if (allowEnrolledStudent) {
            if (!enrollmentRepository.existsByCourseIdAndStudentId(courseId, userId)) {
                throw new AccessDeniedException("Bạn không thuộc danh sách sinh viên của lớp học phần này!");
            }
            return;
        }

        throw new AccessDeniedException("Bạn không có quyền truy cập chức năng này!");
    }
}
