package com.example.attendance.controller;

import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.SemesterRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/semesters")
public class SemesterController {

    private final SemesterRepository semesterRepository;
    private final UserService userService;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final CourseRepository courseRepository;

    public SemesterController(SemesterRepository semesterRepository,
                              UserService userService,
                              StudentEnrollmentRepository studentEnrollmentRepository,
                              CourseRepository courseRepository) {
        this.semesterRepository = semesterRepository;
        this.userService = userService;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.courseRepository = courseRepository;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getAllSemesters(
            Authentication authentication,
            @RequestParam(required = false, defaultValue = "false") boolean includeFuture) {
        List<Semester> list;
        java.time.LocalDate today = java.time.LocalDate.now();

        boolean isAdmin = false;
        if (authentication != null && authentication.isAuthenticated()) {
            try {
                String userId = authentication.getName();
                User user = userService.getUserById(userId);
                if (user != null && user.getRole() == Role.ADMIN) {
                    isAdmin = true;
                    // Quản trị viên: load toàn bộ học kì có trong hệ thống (kể cả tương lai)
                    list = semesterRepository.findAllByOrderByIdAsc();
                } else if (user != null && user.getRole() == Role.STUDENT) {
                    // Sinh viên: chỉ load học kì mà bản thân có dữ liệu học phần
                    List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(user.getId());
                    list = enrollments.stream()
                            .map(e -> e.getCourse() != null ? e.getCourse().getSemester() : null)
                            .filter(Objects::nonNull)
                            .distinct()
                            .sorted(java.util.Comparator.comparing(Semester::getId, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                            .collect(Collectors.toList());
                } else if (user != null && user.getRole() == Role.LECTURER) {
                    // Giảng viên: chỉ load học kì mà bản thân có dữ liệu học phần
                    List<Course> courses = courseRepository.findByLecturerId(user.getId());
                    list = courses.stream()
                            .map(Course::getSemester)
                            .filter(Objects::nonNull)
                            .distinct()
                            .sorted(java.util.Comparator.comparing(Semester::getId, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                            .collect(Collectors.toList());
                } else {
                    list = semesterRepository.findAllByOrderByIdAsc();
                }
            } catch (Exception ex) {
                list = semesterRepository.findAllByOrderByIdAsc();
            }
        } else {
            list = semesterRepository.findAllByOrderByIdAsc();
        }

        // Đối với sinh viên và giảng viên: chỉ load các học kỳ trong quá khứ và hiện tại, không load các học kỳ chưa tới thời gian diễn ra
        // Đối với quản trị viên: luôn load được hết tất cả học kỳ
        if (!includeFuture && !isAdmin) {
            list = list.stream()
                    .filter(s -> s.getStartDate() == null || !s.getStartDate().isAfter(today))
                    .collect(Collectors.toList());
        }

        // Find active semester matching today
        Semester activeMatch = list.stream()
                .filter(s -> s.getStartDate() != null && s.getEndDate() != null
                        && !today.isBefore(s.getStartDate()) && !today.isAfter(s.getEndDate()))
                .findFirst().orElse(null);

        // Fallback: if none matches today, pick the last non-expired one or the latest one
        if (activeMatch == null && !list.isEmpty()) {
            activeMatch = list.stream()
                    .filter(s -> s.getEndDate() != null && !today.isAfter(s.getEndDate()))
                    .findFirst()
                    .orElse(list.get(list.size() - 1));
        }

        final Long currentId = activeMatch != null ? activeMatch.getId() : null;

        List<Map<String, Object>> result = list.stream().map(s -> {
            Map<String, Object> map = new java.util.HashMap<>();
            map.put("id", s.getId());
            map.put("name", s.getName());
            map.put("startDate", s.getStartDate());
            map.put("endDate", s.getEndDate());
            map.put("isCurrent", currentId != null && currentId.equals(s.getId()));
            return map;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Semester> createSemester(@RequestBody Map<String, String> body) {
        String name = body.get("name");
        String startDateStr = body.get("startDate");
        String endDateStr = body.get("endDate");

        java.time.LocalDate startDate = (startDateStr != null && !startDateStr.isBlank())
                ? java.time.LocalDate.parse(startDateStr) : java.time.LocalDate.now();
        java.time.LocalDate endDate = (endDateStr != null && !endDateStr.isBlank())
                ? java.time.LocalDate.parse(endDateStr) : startDate.plusMonths(4);

        Semester existing = semesterRepository.findByName(name).orElse(null);
        if (existing != null) {
            return ResponseEntity.ok(existing);
        }

        Semester semester = new Semester(name, startDate, endDate);
        return ResponseEntity.ok(semesterRepository.save(semester));
    }
}
