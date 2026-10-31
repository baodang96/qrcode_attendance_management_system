package com.example.attendance.service;

import com.example.attendance.dto.AnnouncementRequest;
import com.example.attendance.dto.AnnouncementResponse;
import com.example.attendance.entity.*;
import com.example.attendance.repository.AnnouncementCourseRepository;
import com.example.attendance.repository.AnnouncementRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AnnouncementService {

    private static final Logger log = LoggerFactory.getLogger(AnnouncementService.class);

    private final AnnouncementRepository announcementRepository;
    private final AnnouncementCourseRepository announcementCourseRepository;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public AnnouncementService(AnnouncementRepository announcementRepository,
                               AnnouncementCourseRepository announcementCourseRepository,
                               CourseRepository courseRepository,
                               StudentEnrollmentRepository studentEnrollmentRepository,
                               UserRepository userRepository,
                               NotificationService notificationService) {
        this.announcementRepository = announcementRepository;
        this.announcementCourseRepository = announcementCourseRepository;
        this.courseRepository = courseRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    /**
     * Giảng viên hoặc Admin tạo thông báo cho 1 hoặc nhiều lớp học phần.
     */
    @Transactional
    public AnnouncementResponse createAnnouncement(User sender, AnnouncementRequest request) {
        List<Course> selectedCourses = courseRepository.findAllById(request.getCourseIds());
        if (selectedCourses.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy các lớp học phần được chọn");
        }

        boolean isAdmin = sender.getRole() == Role.ADMIN;
        java.time.LocalDate today = java.time.LocalDate.now();

        // Kiểm tra từng lớp học phần
        for (Course course : selectedCourses) {
            // 1. Ràng buộc: Chỉ được gửi thông báo cho các lớp thuộc học kỳ đang hoạt động (cho cả Giảng viên và Admin)
            Semester semester = course.getSemester();
            boolean isSemesterActive = semester != null && (
                    Boolean.TRUE.equals(semester.isCurrent()) ||
                    (semester.getEndDate() != null && !today.isAfter(semester.getEndDate()))
            );
            if (!isSemesterActive) {
                throw new IllegalArgumentException("Lớp '" + course.getName() + "' thuộc học kỳ đã kết thúc hoặc chưa diễn ra. Chỉ được gửi thông báo cho các lớp thuộc học kỳ đang hoạt động.");
            }

            // 2. Nếu là Giảng viên, kiểm tra ràng buộc phân công phụ trách
            if (!isAdmin) {
                if (course.getLecturer() == null || !course.getLecturer().getId().equals(sender.getId())) {
                    throw new IllegalArgumentException("Bạn không phải giảng viên phụ trách lớp: " + course.getName());
                }
            }
        }

        // Tạo thông báo
        Announcement announcement = new Announcement(sender, request.getTitle().trim(), request.getContent().trim());
        announcement = announcementRepository.save(announcement);

        // Lưu liên kết các lớp
        List<AnnouncementCourse> acList = new ArrayList<>();
        Set<Long> studentIdsToNotify = new HashSet<>();

        for (Course course : selectedCourses) {
            AnnouncementCourse ac = new AnnouncementCourse(announcement, course);
            acList.add(ac);

            // Tìm tất cả sinh viên trong lớp
            List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByCourseId(course.getId());
            for (StudentEnrollment se : enrollments) {
                if (se.getStudent() != null) {
                    studentIdsToNotify.add(se.getStudent().getId());
                }
            }
        }
        announcementCourseRepository.saveAll(acList);
        announcement.setCourses(acList);

        // Gửi push notification và lưu log cho tất cả sinh viên
        if (!studentIdsToNotify.isEmpty()) {
            String notiTitle = (isAdmin ? "📢 [Hệ thống] " : "📢 [GV " + sender.getName() + "] ") + announcement.getTitle();
            String notiBody = announcement.getContent();
            Map<String, String> data = Map.of(
                    "type", "ANNOUNCEMENT",
                    "announcementId", announcement.getId().toString(),
                    "senderRole", isAdmin ? "ADMIN" : "LECTURER",
                    "senderName", isAdmin ? "Hệ thống" : sender.getName()
            );

            notificationService.sendToUsers(new ArrayList<>(studentIdsToNotify), isAdmin ? "SYSTEM" : "ANNOUNCEMENT", notiTitle, notiBody, data);
            log.info("Sent announcement push from {} ({}) to {} students across {} courses",
                    sender.getName(), sender.getRole(), studentIdsToNotify.size(), selectedCourses.size());
        }

        return new AnnouncementResponse(announcement);
    }

    @Transactional
    public AnnouncementResponse createAnnouncement(Long lecturerId, AnnouncementRequest request) {
        User sender = userRepository.findById(lecturerId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng"));
        return createAnnouncement(sender, request);
    }

    /**
     * Lấy danh sách thông báo gửi bởi giảng viên hoặc admin
     */
    @Transactional(readOnly = true)
    public List<AnnouncementResponse> getAnnouncementsByLecturer(Long lecturerId) {
        return announcementRepository.findBySenderIdOrderByCreatedAtDesc(lecturerId)
                .stream()
                .map(AnnouncementResponse::new)
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách thông báo cho sinh viên
     */
    @Transactional(readOnly = true)
    public List<AnnouncementResponse> getAnnouncementsForStudent(Long studentId, int page, int size) {
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(studentId);
        if (enrollments.isEmpty()) {
            return List.of();
        }

        List<Long> courseIds = enrollments.stream()
                .map(e -> e.getCourse().getId())
                .collect(Collectors.toList());

        List<AnnouncementCourse> acList = announcementCourseRepository.findByCourseIdIn(courseIds);
        List<Long> announcementIds = acList.stream()
                .map(ac -> ac.getAnnouncement().getId())
                .distinct()
                .collect(Collectors.toList());

        if (announcementIds.isEmpty()) {
            return List.of();
        }

        return announcementRepository.findAllById(announcementIds).stream()
                .sorted(Comparator.comparing(Announcement::getCreatedAt).reversed())
                .skip((long) page * size)
                .limit(size)
                .map(AnnouncementResponse::new)
                .collect(Collectors.toList());
    }
}
