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

/**
 * Dịch vụ quản lý nghiệp vụ thông báo lớp học phần cho Giảng viên, Quản trị viên và Sinh viên.
 * Hỗ trợ tạo thông báo, ràng buộc phân quyền theo học kỳ/lớp phụ trách, gửi thông báo đẩy (push notification) và truy vấn danh sách thông báo.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class AnnouncementService {

    // Bộ ghi log phục vụ theo dõi quá trình tạo và gửi thông báo trong hệ thống
    private static final Logger log = LoggerFactory.getLogger(AnnouncementService.class);

    // Repository thao tác dữ liệu bảng thông báo (Announcement) trong cơ sở dữ liệu
    private final AnnouncementRepository announcementRepository;
    // Repository thao tác bảng trung gian liên kết giữa thông báo và các lớp học phần nhận thông báo
    private final AnnouncementCourseRepository announcementCourseRepository;
    // Repository truy vấn thông tin các lớp học phần (Course)
    private final CourseRepository courseRepository;
    // Repository truy vấn danh sách đăng ký học phần của sinh viên để xác định người nhận thông báo
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    // Repository truy vấn thông tin tài khoản người dùng gửi thông báo
    private final UserRepository userRepository;
    // Dịch vụ gửi thông báo đẩy (FCM) và lưu lịch sử thông báo cho sinh viên
    private final NotificationService notificationService;

    /**
     * Khởi tạo AnnouncementService với các repository và dịch vụ phụ thuộc cần thiết thông qua Dependency Injection.
     * Nhận vào các đối tượng truy xuất dữ liệu thông báo, liên kết thông báo - lớp học, lớp học phần, đăng ký sinh viên, người dùng và dịch vụ gửi push notification.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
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
     * Giảng viên hoặc Admin tạo thông báo mới và gửi tới 1 hoặc nhiều lớp học phần.
     * Cách hoạt động:
     * 1. Truy vấn danh sách lớp học phần từ danh sách ID trong request, báo lỗi nếu rỗng.
     * 2. Kiểm tra từng lớp học phần phải thuộc học kỳ đang hoạt động; nếu người gửi là Giảng viên thì kiểm tra thêm quyền phụ trách lớp.
     * 3. Khởi tạo và lưu bản ghi Announcement vào cơ sở dữ liệu, sau đó tạo các liên kết AnnouncementCourse và gom danh sách ID sinh viên thuộc các lớp đó.
     * 4. Nếu có sinh viên trong các lớp được chọn, tạo tiêu đề/nội dung/metadata và gọi NotificationService để bắn thông báo đẩy (push notification).
     * 5. Trả về đối tượng AnnouncementResponse chứa thông tin chi tiết thông báo vừa tạo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AnnouncementResponse createAnnouncement(User sender, AnnouncementRequest request) {
        // Danh sách các thực thể lớp học phần được truy vấn từ danh sách mã lớp mà người gửi đã chọn
        List<Course> selectedCourses = courseRepository.findAllById(request.getCourseIds());
        if (selectedCourses.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy các lớp học phần được chọn");
        }

        // Cờ đánh dấu người gửi có vai trò Quản trị viên (ADMIN) hay không để phân quyền kiểm tra và hiển thị nhãn thông báo
        boolean isAdmin = sender.getRole() == Role.ADMIN;
        // Ngày hiện tại của hệ thống dùng để đối chiếu thời hạn kết thúc của học kỳ
        java.time.LocalDate today = java.time.LocalDate.now();

        // Kiểm tra từng lớp học phần trong danh sách được chọn
        for (Course course : selectedCourses) {
            // 1. Ràng buộc: Chỉ được gửi thông báo cho các lớp thuộc học kỳ đang hoạt động (cho cả Giảng viên và Admin)
            // Học kỳ gắn với lớp học phần đang được kiểm tra
            Semester semester = course.getSemester();
            // Cờ xác định học kỳ còn hiệu lực hoạt động (được đánh dấu hiện tại hoặc chưa quá ngày kết thúc)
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

        // Thực thể thông báo mới được khởi tạo với người gửi, tiêu đề và nội dung đã cắt khoảng trắng thừa
        Announcement announcement = new Announcement(sender, request.getTitle().trim(), request.getContent().trim());
        announcement = announcementRepository.save(announcement);

        // Danh sách các bản ghi liên kết giữa thông báo vừa tạo và từng lớp học phần nhận thông báo
        List<AnnouncementCourse> acList = new ArrayList<>();
        // Tập hợp lưu các ID sinh viên duy nhất (không trùng lặp) cần nhận thông báo đẩy từ tất cả các lớp được chọn
        Set<Long> studentIdsToNotify = new HashSet<>();

        for (Course course : selectedCourses) {
            // Đối tượng liên kết giữa thông báo hiện tại với lớp học phần đang duyệt
            AnnouncementCourse ac = new AnnouncementCourse(announcement, course);
            acList.add(ac);

            // Danh sách bản ghi đăng ký học phần của tất cả sinh viên thuộc lớp đang duyệt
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
            // Tiêu đề thông báo đẩy có gắn tiền tố phân biệt Hệ thống hoặc tên Giảng viên gửi
            String notiTitle = (isAdmin ? "📢 [Hệ thống] " : "📢 [GV " + sender.getName() + "] ") + announcement.getTitle();
            // Nội dung chi tiết của thông báo đẩy hiển thị trên thiết bị sinh viên
            String notiBody = announcement.getContent();
            // Bản đồ dữ liệu đính kèm (payload data) gửi qua FCM để ứng dụng client điều hướng và hiển thị đúng loại thông báo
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

    /**
     * Phương thức nạp chồng tạo thông báo dựa trên ID của người gửi (giảng viên hoặc quản trị viên) và dữ liệu yêu cầu.
     * Cách hoạt động: Tìm kiếm thực thể User theo lecturerId trong cơ sở dữ liệu (ném ngoại lệ nếu không tồn tại),
     * sau đó ủy quyền xử lý nghiệp vụ tạo thông báo cho phương thức createAnnouncement(User, AnnouncementRequest).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AnnouncementResponse createAnnouncement(Long lecturerId, AnnouncementRequest request) {
        // Thực thể người dùng (giảng viên hoặc admin) đóng vai trò người gửi thông báo được truy vấn theo ID
        User sender = userRepository.findById(lecturerId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy thông tin người dùng"));
        return createAnnouncement(sender, request);
    }

    /**
     * Lấy danh sách toàn bộ thông báo đã được gửi bởi một giảng viên hoặc quản trị viên cụ thể.
     * Cách hoạt động: Truy vấn các bản ghi Announcement theo senderId sắp xếp giảm dần theo thời gian tạo (mới nhất lên đầu),
     * sau đó ánh xạ từng thực thể sang DTO AnnouncementResponse để trả về cho tầng giao diện.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<AnnouncementResponse> getAnnouncementsByLecturer(Long lecturerId) {
        return announcementRepository.findBySenderIdOrderByCreatedAtDesc(lecturerId)
                .stream()
                .map(AnnouncementResponse::new)
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách thông báo dành cho một sinh viên cụ thể có hỗ trợ phân trang thủ công (page, size).
     * Cách hoạt động:
     * 1. Tìm tất cả các lớp học phần mà sinh viên đang theo học thông qua bảng đăng ký StudentEnrollment.
     * 2. Truy vấn các bản ghi liên kết AnnouncementCourse của những lớp đó và trích xuất danh sách ID thông báo duy nhất.
     * 3. Tải danh sách Announcement từ cơ sở dữ liệu, sắp xếp mới nhất trước, cắt dữ liệu phân trang theo page và size rồi chuyển đổi sang AnnouncementResponse.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<AnnouncementResponse> getAnnouncementsForStudent(Long studentId, int page, int size) {
        // Danh sách các bản ghi đăng ký lớp học phần của sinh viên dùng để xác định các lớp mà sinh viên tham gia
        List<StudentEnrollment> enrollments = studentEnrollmentRepository.findByStudentId(studentId);
        if (enrollments.isEmpty()) {
            return List.of();
        }

        // Danh sách ID của các lớp học phần mà sinh viên đã đăng ký
        List<Long> courseIds = enrollments.stream()
                .map(e -> e.getCourse().getId())
                .collect(Collectors.toList());

        // Danh sách các bản ghi liên kết thông báo - lớp học tương ứng với các lớp của sinh viên
        List<AnnouncementCourse> acList = announcementCourseRepository.findByCourseIdIn(courseIds);
        // Danh sách các ID thông báo không trùng lặp được gửi tới các lớp của sinh viên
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
