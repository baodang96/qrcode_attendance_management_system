package com.example.attendance.controller;

import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.User;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Internal REST endpoints consumed exclusively by messaging-service (protected by X-Internal-Api-Key)
 * to validate course/student/lecturer chat eligibility and batch-enrich user/course metadata.
 */
@RestController
@RequestMapping("/internal/messaging")
public class InternalMessagingContextController {

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;

    public InternalMessagingContextController(
            UserRepository userRepository,
            CourseRepository courseRepository,
            StudentEnrollmentRepository studentEnrollmentRepository) {
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
    }

    @GetMapping("/validate-conversation")
    public ResponseEntity<ConversationValidationResponse> validateConversation(
            @RequestParam Long courseId,
            @RequestParam Long userId1,
            @RequestParam Long userId2) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));
        User user1 = userRepository.findById(userId1)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));
        User user2 = userRepository.findById(userId2)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người nhận"));

        User student;
        User lecturer;
        if (user1.getRole() == Role.STUDENT && user2.getRole() == Role.LECTURER) {
            student = user1;
            lecturer = user2;
        } else if (user1.getRole() == Role.LECTURER && user2.getRole() == Role.STUDENT) {
            lecturer = user1;
            student = user2;
        } else {
            throw new IllegalArgumentException("Chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên trong cùng lớp học phần");
        }

        if (course.getLecturer() == null || !course.getLecturer().getId().equals(lecturer.getId())) {
            throw new IllegalArgumentException("Giảng viên không phụ trách lớp học phần này");
        }

        boolean enrolled = studentEnrollmentRepository.findByCourseIdAndStudentId(courseId, student.getId()).isPresent();
        if (!enrolled) {
            throw new IllegalArgumentException("Sinh viên chưa ghi danh vào lớp học phần này");
        }

        Semester sem = course.getSemester();
        boolean active = isSemesterActive(sem);

        return ResponseEntity.ok(new ConversationValidationResponse(
                course.getId(),
                course.getName(),
                course.getCode(),
                sem != null ? sem.getId() : null,
                sem != null ? sem.getName() : null,
                active,
                student.getId(),
                student.getName(),
                student.getStudentCode(),
                lecturer.getId(),
                lecturer.getName()
        ));
    }

    @PostMapping("/metadata")
    public ResponseEntity<MetadataBatchResponse> getMetadata(@RequestBody MetadataBatchRequest request) {
        Map<Long, UserSummary> users = new LinkedHashMap<>();
        if (request.userIds() != null && !request.userIds().isEmpty()) {
            for (User u : userRepository.findAllById(request.userIds())) {
                users.put(u.getId(), new UserSummary(
                        u.getId(),
                        u.getName(),
                        u.getRole() != null ? u.getRole().name() : "STUDENT",
                        u.getStudentCode()));
            }
        }

        Map<Long, CourseSummary> courses = new LinkedHashMap<>();
        if (request.courseIds() != null && !request.courseIds().isEmpty()) {
            for (Course c : courseRepository.findAllById(request.courseIds())) {
                Semester sem = c.getSemester();
                courses.put(c.getId(), new CourseSummary(
                        c.getId(),
                        c.getName(),
                        c.getCode(),
                        sem != null ? sem.getId() : null,
                        sem != null ? sem.getName() : null,
                        isSemesterActive(sem),
                        c.getLecturer() != null ? c.getLecturer().getId() : null));
            }
        }

        return ResponseEntity.ok(new MetadataBatchResponse(users, courses));
    }

    private boolean isSemesterActive(Semester sem) {
        if (sem == null || sem.getEndDate() == null) return true;
        return !LocalDate.now().isAfter(sem.getEndDate());
    }

    public record UserSummary(Long id, String name, String role, String studentCode) {}
    public record CourseSummary(Long id, String name, String code, Long semesterId, String semesterName, boolean semesterActive, Long lecturerId) {}
    public record ConversationValidationResponse(
            Long courseId, String courseName, String courseCode,
            Long semesterId, String semesterName, boolean semesterActive,
            Long studentId, String studentName, String studentCode,
            Long lecturerId, String lecturerName) {}
    public record MetadataBatchRequest(List<Long> userIds, List<Long> courseIds) {}
    public record MetadataBatchResponse(Map<Long, UserSummary> users, Map<Long, CourseSummary> courses) {}
}
