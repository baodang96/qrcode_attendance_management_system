package com.example.attendance.service;

import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.ReopenSessionRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.exception.SessionExpiredException;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.repository.AttendanceRecordRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Dịch vụ nghiệp vụ quản lý vòng đời phiên điểm danh QR Code (tạo phiên, gia hạn, đóng phiên,
 * kiểm tra hết hạn tự động, sinh mã PIN từ token và xác thực phiên khi sinh viên điểm danh).
 *
 * @author baodang96
 */
@Service
public class SessionService {

    // Repository thao tác dữ liệu bảng phiên điểm danh (ClassSession) trong cơ sở dữ liệu
    private final ClassSessionRepository sessionRepository;
    // Repository thao tác dữ liệu bảng lớp học phần (Course) trong cơ sở dữ liệu
    private final CourseRepository courseRepository;
    // Repository thao tác dữ liệu bảng người dùng (User - giảng viên, sinh viên)
    private final UserRepository userRepository;
    // Repository thao tác dữ liệu bản ghi điểm danh (AttendanceRecord) để thống kê số lượng đã điểm danh
    private final AttendanceRecordRepository attendanceRecordRepository;
    // Repository thao tác dữ liệu đăng ký học phần của sinh viên (StudentEnrollment)
    private final StudentEnrollmentRepository enrollmentRepository;
    // Dịch vụ gửi thông báo đẩy (push notification) đến người dùng trong hệ thống
    private final NotificationService notificationService;
    // Dịch vụ xử lý lịch buổi học, tiết học và thời gian hiệu lực của lớp học phần
    private final CourseLessonService courseLessonService;
    // Dịch vụ ký và xác thực mã QR động theo khung thời gian (HMAC-SHA256, cấu hình QR_ROTATION_SECONDS)
    private DynamicQrTokenService dynamicQrTokenService;
    // Dịch vụ Redis cache phiên QR đang mở và ánh xạ mã PIN 6 số tốc độ cao
    private RedisQrSessionCacheService redisQrSessionCacheService;
    // Dịch vụ xóa cache báo cáo chuyên cần & dự báo AI khi trạng thái phiên thay đổi
    private CacheInvalidationService cacheInvalidationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setDynamicQrTokenService(DynamicQrTokenService dynamicQrTokenService) {
        this.dynamicQrTokenService = dynamicQrTokenService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setRedisQrSessionCacheService(RedisQrSessionCacheService redisQrSessionCacheService) {
        this.redisQrSessionCacheService = redisQrSessionCacheService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setCacheInvalidationService(CacheInvalidationService cacheInvalidationService) {
        this.cacheInvalidationService = cacheInvalidationService;
    }

    /**
     * Khởi tạo SessionService với các repository và dịch vụ phụ thuộc thông qua Constructor Injection.
     * Nhận vào các đối tượng truy xuất dữ liệu phiên học, lớp học phần, người dùng, bản ghi điểm danh,
     * danh sách đăng ký lớp, dịch vụ thông báo và dịch vụ lịch buổi học để gán cho các biến thành viên.
     *
     * @author baodang96
     */
    public SessionService(ClassSessionRepository sessionRepository,
                          CourseRepository courseRepository,
                          UserRepository userRepository,
                          AttendanceRecordRepository attendanceRecordRepository,
                          StudentEnrollmentRepository enrollmentRepository,
                          NotificationService notificationService,
                          CourseLessonService courseLessonService) {
        this.sessionRepository = sessionRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.notificationService = notificationService;
        this.courseLessonService = courseLessonService;
    }

    /**
     * Chuyển đổi chuỗi ký tự sang kiểu số nguyên dài Long một cách an toàn.
     * Nhận vào chuỗi val; nếu chuỗi rỗng, null hoặc sai định dạng số thì trả về null thay vì ném ngoại lệ,
     * ngược lại cắt bỏ khoảng trắng hai đầu và trả về giá trị Long tương ứng.
     *
     * @author baodang96
     */
    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * Tạo mới một phiên điểm danh QR cho lớp học phần bởi giảng viên phụ trách.
     * Nhận thông tin cấu hình phiên từ CreateSessionRequest và mã giảng viên lecturerId;
     * kiểm tra sự tồn tại và trạng thái hoạt động của học phần, xác thực giảng viên sở hữu lớp (chống IDOR),
     * kiểm tra khung giờ buổi học hiện tại và ràng buộc mỗi buổi học chỉ tạo tối đa 1 mã QR,
     * sau đó khởi tạo phiên điểm danh kèm cấu hình tọa độ GPS (nếu có), lưu vào DB, gửi thông báo đẩy
     * cho toàn bộ sinh viên trong lớp và trả về đối tượng SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse createSession(CreateSessionRequest request, String lecturerId) {
        // Mã định dạng số Long của lớp học phần được chuyển đổi từ chuỗi classGroupId trong request
        Long courseId = parseLong(request.getClassGroupId());
        // Thực thể lớp học phần truy vấn từ cơ sở dữ liệu theo courseId
        Course course = (courseId != null)
                ? courseRepository.findById(courseId).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + request.getClassGroupId()))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + request.getClassGroupId());
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh!");
        }

        // Mã định dạng số Long của giảng viên được chuyển đổi từ tham số lecturerId
        Long lecId = parseLong(lecturerId);
        // Thực thể người dùng (giảng viên) truy vấn từ cơ sở dữ liệu theo lecId
        User lecturer = (lecId != null)
                ? userRepository.findById(lecId).orElseThrow(() -> new ResourceNotFoundException("Lecturer not found: " + lecturerId))
                : null;
        if (lecturer == null) {
            throw new ResourceNotFoundException("Lecturer not found: " + lecturerId);
        }

        // Kiểm tra quyền sở hữu lớp học phần (C1 - chống IDOR)
        if (course.getLecturer() == null || !course.getLecturer().getId().equals(lecturer.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("Bạn không phải giảng viên phụ trách lớp học phần này!");
        }

        // Chuỗi mã định danh ngẫu nhiên UUID duy nhất dùng làm token cho mã QR điểm danh
        String qrToken = UUID.randomUUID().toString();
        // Mốc thời gian hiện tại của hệ thống dùng để kiểm tra lịch học và tính thời hạn QR
        Instant now = courseLessonService.nowInstant();

        // Kiểm tra ràng buộc: Chỉ cho phép tạo mã QR trong thời gian buổi học của lớp
        // Thực thể buổi học đang diễn ra của lớp học phần tại thời điểm hiện tại
        com.example.attendance.entity.CourseLesson activeLesson = courseLessonService
                .findActiveLessonForCourse(course.getId(), now)
                .orElseThrow(() -> {
                    // Chuỗi thông báo bổ sung cho biết thời gian buổi học sắp tới gần nhất (nếu có)
                    String nextMsg = courseLessonService.findNextUpcomingLesson(course.getId(), now)
                            .map(next -> " Buổi học tiếp theo: " + courseLessonService.formatLessonWindow(next))
                            .orElse(" Lớp chưa có lịch buổi học sắp tới.");
                    return new IllegalStateException("Chỉ được phép tạo mã QR trong thời gian tiết học của lớp này!" + nextMsg);
                });

        // Kiểm tra ràng buộc: Mỗi buổi học chỉ được tạo duy nhất 1 mã QR
        if (sessionRepository.existsByLessonId(activeLesson.getId())) {
            throw new IllegalStateException("Buổi học thứ " + activeLesson.getLessonOrder()
                    + " đã được tạo mã QR. Mỗi buổi học chỉ được tạo 1 mã duy nhất!");
        }

        // Mốc thời gian kết thúc của buổi học hiện tại để giới hạn thời gian hiệu lực tối đa của mã QR
        Instant lessonEnd = courseLessonService.getLessonEndInstant(activeLesson);
        // Mốc thời gian hết hạn của mã QR tính từ thời điểm hiện tại cộng thêm số phút cấu hình
        Instant expiresAt = now.plus(request.getDurationMinutes(), ChronoUnit.MINUTES);
        if (expiresAt.isAfter(lessonEnd)) {
            expiresAt = lessonEnd;
        }

        // Đối tượng phiên điểm danh mới khởi tạo với thông tin học phần, giảng viên, thời gian và mã QR
        ClassSession session = new ClassSession(course, lecturer, now, qrToken, expiresAt);
        session.setLesson(activeLesson);
        if (request.getLatitude() != null && request.getLongitude() != null) {
            session.setLatitude(request.getLatitude());
            session.setLongitude(request.getLongitude());
            session.setMaxRadiusMeters(request.getMaxRadiusMeters() != null ? request.getMaxRadiusMeters() : 100.0);
        }
        session = sessionRepository.save(session);
        if (redisQrSessionCacheService != null) {
            redisQrSessionCacheService.cacheActiveSession(session, now);
        }
        if (cacheInvalidationService != null) {
            cacheInvalidationService.evictCourseLessonCaches(course.getId());
        }

        // Gửi push notification đến tất cả sinh viên trong lớp
        try {
            // Danh sách các bản ghi đăng ký học phần của sinh viên thuộc lớp học này
            List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(course.getId());
            // Danh sách ID của các sinh viên sẽ nhận thông báo đẩy khi phiên điểm danh mở
            List<Long> studentIds = new ArrayList<>();
            // Duyệt qua từng bản ghi đăng ký e để trích xuất ID sinh viên hợp lệ
            for (StudentEnrollment e : enrollments) {
                if (e.getStudent() != null && e.getStudent().getId() != null) {
                    studentIds.add(e.getStudent().getId());
                }
            }
            if (!studentIds.isEmpty()) {
                // Tiêu đề của thông báo đẩy gửi tới sinh viên khi mở phiên điểm danh
                String title = "🔔 Mở phiên điểm danh: " + course.getName();
                // Nội dung chi tiết của thông báo đẩy hiển thị tên giảng viên và thời lượng điểm danh
                String body = "Giảng viên " + lecturer.getName() + " vừa mở phiên điểm danh (" + request.getDurationMinutes() + " phút). Hãy vào app để điểm danh ngay!";
                // Bản đồ dữ liệu đính kèm (payload) của thông báo để ứng dụng điều hướng tới đúng phiên/lớp học
                java.util.Map<String, String> data = java.util.Map.of(
                        "type", "SESSION_OPENED",
                        "sessionId", session.getId().toString(),
                        "courseId", course.getId().toString()
                );
                notificationService.sendToUsers(studentIds, "SESSION_OPENED", title, body, data);
            }
        } catch (Exception ex) {
            // Log nhưng không làm gián đoạn việc tạo phiên
        }

        return toResponse(session);
    }

    /**
     * Kiểm tra và cập nhật đồng loạt trạng thái các phiên điểm danh đã hết thời hạn hiệu lực.
     * Duyệt qua 3 nhóm phiên trong DB tại thời điểm hiện tại:
     * (1) Phiên ACTIVE đã quá giờ hết hạn QR sẽ chuyển sang EXPIRED (hoặc CLOSED nếu hết khung giờ mở lại);
     * (2) Phiên REOPENED đã quá giờ hết hạn QR mới sẽ chuyển thẳng sang CLOSED;
     * (3) Phiên EXPIRED đã quá 1 giờ từ lúc tạo hoặc quá giờ kết thúc buổi học sẽ tự động chuyển sang CLOSED.
     *
     * @author baodang96
     */
    @Transactional
    public void checkAndUpdateExpiredSessions() {
        // Mốc thời gian hiện tại dùng làm chuẩn so sánh thời hạn của các phiên điểm danh
        Instant now = courseLessonService.nowInstant();

        // 1. ACTIVE sessions whose QR has expired -> transition to EXPIRED (or CLOSED if past reopen window)
        // Danh sách các phiên điểm danh đang ở trạng thái ACTIVE trong cơ sở dữ liệu
        List<ClassSession> activeSessions = sessionRepository.findByStatus(SessionStatus.ACTIVE);
        // Duyệt qua từng phiên đang hoạt động để kiểm tra thời hạn mã QR
        for (ClassSession session : activeSessions) {
            if (session.getQrExpiresAt() != null && !session.getQrExpiresAt().isAfter(now)) {
                if (session.getOriginalExpiredAt() == null) {
                    session.setOriginalExpiredAt(session.getQrExpiresAt());
                }
                if (session.getEndedAt() == null) {
                    session.setEndedAt(session.getQrExpiresAt());
                }
                session.setStatus(SessionStatus.EXPIRED);
                if (!courseLessonService.canSessionReopenWithinLesson(session, now)) {
                    session.setStatus(SessionStatus.CLOSED);
                }
                sessionRepository.save(session);
                if (redisQrSessionCacheService != null) {
                    redisQrSessionCacheService.evictActiveSession(session);
                }
                if (cacheInvalidationService != null && session.getCourse() != null) {
                    cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
                }
            }
        }

        // 2. REOPENED sessions whose new QR has expired -> transition to CLOSED
        // Danh sách các phiên điểm danh đã được mở lại (trạng thái REOPENED) trong cơ sở dữ liệu
        List<ClassSession> reopenedSessions = sessionRepository.findByStatus(SessionStatus.REOPENED);
        // Duyệt qua từng phiên đã mở lại để đóng phiên nếu mã QR gia hạn đã hết hạn
        for (ClassSession session : reopenedSessions) {
            if (session.getQrExpiresAt() != null && !session.getQrExpiresAt().isAfter(now)) {
                session.setStatus(SessionStatus.CLOSED);
                session.setEndedAt(session.getQrExpiresAt());
                sessionRepository.save(session);
                if (redisQrSessionCacheService != null) {
                    redisQrSessionCacheService.evictActiveSession(session);
                }
                if (cacheInvalidationService != null && session.getCourse() != null) {
                    cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
                }
            }
        }

        // 3. EXPIRED sessions past 1 hour since creation OR past lesson end time -> auto-transition to CLOSED
        // Danh sách các phiên điểm danh đang ở trạng thái EXPIRED chờ khả năng gia hạn
        List<ClassSession> expiredSessions = sessionRepository.findByStatus(SessionStatus.EXPIRED);
        // Duyệt qua từng phiên hết hạn để đóng hẳn nếu không còn nằm trong khung giờ cho phép mở lại
        for (ClassSession session : expiredSessions) {
            if (!courseLessonService.canSessionReopenWithinLesson(session, now)) {
                session.setStatus(SessionStatus.CLOSED);
                sessionRepository.save(session);
                if (redisQrSessionCacheService != null) {
                    redisQrSessionCacheService.evictActiveSession(session);
                }
                if (cacheInvalidationService != null && session.getCourse() != null) {
                    cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
                }
            }
        }
    }

    /**
     * Tác vụ chạy ngầm định kỳ mỗi 10 giây (10000ms) để tự động rà soát và chuyển trạng thái
     * các phiên ACTIVE hết hạn sang EXPIRED/CLOSED, cũng như các phiên REOPENED hết hạn hoặc EXPIRED
     * quá 1 giờ / quá giờ kết thúc tiết học thành CLOSED.
     *
     * @author baodang96
     */
    @Scheduled(fixedRate = 10000)
    @Transactional
    public void scheduledCheckExpiredAndClosedSessions() {
        checkAndUpdateExpiredSessions();
    }

    /**
     * Mở lại (gia hạn) phiên điểm danh cho sinh viên đi trễ dựa trên số phút gia hạn đơn giản.
     * Nhận vào mã phiên sessionId, thời lượng durationMinutes và mã giảng viên lecturerId;
     * đóng gói thời lượng vào đối tượng ReopenSessionRequest rồi ủy quyền xử lý cho hàm reopenSession đầy đủ,
     * trả về thông tin phiên sau khi mở lại dưới dạng SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse reopenSession(String sessionId, Integer durationMinutes, String lecturerId) {
        // Đối tượng request chứa thông tin thời lượng phút dùng để gọi hàm gia hạn phiên chính
        ReopenSessionRequest req = new ReopenSessionRequest();
        req.setDurationMinutes(durationMinutes);
        return reopenSession(sessionId, req, lecturerId);
    }

    /**
     * Mở lại (gia hạn) phiên điểm danh đã hết hạn cho sinh viên đi trễ với đầy đủ tham số cấu hình.
     * Nhận vào sessionId, ReopenSessionRequest (thời lượng, tọa độ GPS, bán kính) và lecturerId;
     * cập nhật trạng thái các phiên hết hạn trước, kiểm tra sự tồn tại của phiên, xác thực quyền sở hữu của giảng viên,
     * kiểm tra các ràng buộc (chỉ được gia hạn 1 lần duy nhất, còn trong giờ buổi học, chưa quá 1 giờ từ lúc tạo mã đầu,
     * trạng thái hiện tại phải là EXPIRED), sau đó cấp mã QR mới, lưu DB, gửi thông báo đẩy cho sinh viên và trả về SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse reopenSession(String sessionId, ReopenSessionRequest request, String lecturerId) {
        checkAndUpdateExpiredSessions();
        // Mã định dạng số Long của phiên điểm danh chuyển đổi từ chuỗi sessionId
        Long sid = parseLong(sessionId);
        // Thực thể phiên điểm danh truy vấn từ cơ sở dữ liệu theo sid
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        // Kiểm tra quyền sở hữu lớp/phiên (C1 - chống IDOR)
        if (lecturerId != null && !lecturerId.isBlank()) {
            // Mã định dạng số Long của giảng viên thực hiện yêu cầu mở lại phiên
            Long lecId = parseLong(lecturerId);
            // Cờ kiểm tra xem giảng viên hiện tại có phải người trực tiếp tạo phiên điểm danh này hay không
            boolean isSessionOwner = session.getLecturer() != null && session.getLecturer().getId().equals(lecId);
            // Cờ kiểm tra xem giảng viên hiện tại có phải giảng viên phụ trách lớp học phần của phiên này hay không
            boolean isCourseOwner = session.getCourse() != null && session.getCourse().getLecturer() != null
                    && session.getCourse().getLecturer().getId().equals(lecId);
            if (!isSessionOwner && !isCourseOwner) {
                throw new org.springframework.security.access.AccessDeniedException("Bạn không có quyền gia hạn phiên điểm danh của giảng viên khác!");
            }
        }

        // Mốc thời gian hiện tại dùng để kiểm tra điều kiện gia hạn và tính thời gian hết hạn mới
        Instant now = courseLessonService.nowInstant();

        // Ràng buộc 1: Mỗi buổi chỉ được gia hạn tối đa 1 lần cho sinh viên đi trễ
        if (session.getReopenedAt() != null) {
            throw new IllegalStateException("Buổi học này đã sử dụng lượt gia hạn cho sinh viên đi trễ. Mỗi buổi chỉ được gia hạn 1 lần duy nhất!");
        }

        // Ràng buộc 2 (Phương án A - kiểm tra giờ kết thúc buổi học TRƯỚC trạng thái CLOSED để báo đúng nguyên nhân - H1)
        // Mốc thời gian kết thúc của buổi học gắn với phiên điểm danh (null nếu phiên không gắn buổi học)
        Instant lessonEnd = null;
        if (session.getLesson() != null) {
            lessonEnd = courseLessonService.getLessonEndInstant(session.getLesson());
            if (now.isAfter(lessonEnd)) {
                session.setStatus(SessionStatus.CLOSED);
                sessionRepository.save(session);
                throw new IllegalStateException("Buổi học đã kết thúc. Chỉ được phép gia hạn cho sinh viên đi trễ trong thời gian của buổi học!");
            }
        }

        // Ràng buộc 3: Tối đa 1 giờ sau khi mã ban đầu được tạo
        // Mốc thời gian gốc khi phiên bắt đầu (hoặc lúc hết hạn ban đầu nếu thiếu startedAt) để tính trần 1 giờ
        Instant createdRef = session.getStartedAt() != null ? session.getStartedAt() : session.getOriginalExpiredAt();
        if (createdRef != null && !now.isBefore(createdRef.plus(1, ChronoUnit.HOURS))) {
            session.setStatus(SessionStatus.CLOSED);
            sessionRepository.save(session);
            throw new IllegalStateException("Phiên điểm danh đã quá thời hạn tối đa 1 giờ kể từ khi tạo mã ban đầu và đã được đóng.");
        }

        if (session.getStatus() == SessionStatus.CLOSED) {
            throw new IllegalStateException("Phiên điểm danh đã đóng, không thể gia hạn.");
        }

        if (session.getStatus() != SessionStatus.EXPIRED) {
            throw new IllegalStateException("Chỉ có thể gia hạn khi mã QR ban đầu đã hết hạn (EXPIRED). Trạng thái hiện tại: " + session.getStatus());
        }

        if (session.getOriginalExpiredAt() == null) {
            session.setOriginalExpiredAt(session.getQrExpiresAt());
        }

        // Thời lượng gia hạn tính bằng phút (mặc định là 15 phút nếu request không truyền hoặc không hợp lệ)
        int duration = (request != null && request.getDurationMinutes() != null && request.getDurationMinutes() > 0)
                ? request.getDurationMinutes()
                : 15;
        // Chuỗi UUID mới được sinh ra để làm mã QR token cho lượt điểm danh mở lại
        String newQrToken = UUID.randomUUID().toString();
        // Mốc thời gian hết hạn mới của mã QR sau khi cộng thời lượng gia hạn
        Instant newExpiresAt = now.plus(duration, ChronoUnit.MINUTES);
        if (lessonEnd != null && newExpiresAt.isAfter(lessonEnd)) {
            newExpiresAt = lessonEnd;
        }
        if (createdRef != null) {
            // Mốc giới hạn tối đa đúng 1 giờ kể từ thời điểm tạo phiên ban đầu
            Instant oneHourCap = createdRef.plus(1, ChronoUnit.HOURS);
            if (newExpiresAt.isAfter(oneHourCap)) {
                newExpiresAt = oneHourCap;
            }
        }

        String oldQrToken = session.getQrToken();
        session.setQrToken(newQrToken);
        session.setQrExpiresAt(newExpiresAt);
        session.setReopenedAt(now);
        session.setStatus(SessionStatus.REOPENED);
        session.setEndedAt(null); // Reset endedAt khi mở lại

        // Cập nhật tọa độ và bán kính quét nếu được chọn khi mở lại
        if (request != null) {
            if (request.getLatitude() != null && request.getLongitude() != null) {
                session.setLatitude(request.getLatitude());
                session.setLongitude(request.getLongitude());
            }
            if (request.getMaxRadiusMeters() != null) {
                session.setMaxRadiusMeters(request.getMaxRadiusMeters());
            }
        }

        session = sessionRepository.save(session);
        if (redisQrSessionCacheService != null) {
            if (oldQrToken != null && !oldQrToken.equals(newQrToken)) {
                ClassSession oldRef = new ClassSession();
                oldRef.setId(session.getId());
                oldRef.setQrToken(oldQrToken);
                redisQrSessionCacheService.evictActiveSession(oldRef);
            }
            redisQrSessionCacheService.cacheActiveSession(session, now);
        }
        if (cacheInvalidationService != null && session.getCourse() != null) {
            cacheInvalidationService.evictCourseLessonCaches(session.getCourse().getId());
        }

        // Gửi push notification khi mở lại phiên
        try {
            // Lớp học phần gắn với phiên điểm danh vừa được mở lại
            Course course = session.getCourse();
            // Giảng viên phụ trách phiên điểm danh vừa được mở lại
            User lecturer = session.getLecturer();
            // Danh sách bản ghi đăng ký học phần của sinh viên trong lớp để gửi thông báo
            List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(course.getId());
            // Danh sách ID các sinh viên nhận thông báo mở lại phiên điểm danh
            List<Long> studentIds = new ArrayList<>();
            // Duyệt qua danh sách đăng ký để thu thập ID sinh viên hợp lệ
            for (StudentEnrollment e : enrollments) {
                if (e.getStudent() != null && e.getStudent().getId() != null) {
                    studentIds.add(e.getStudent().getId());
                }
            }
            if (!studentIds.isEmpty()) {
                // Tiêu đề thông báo đẩy báo cho sinh viên biết phiên điểm danh đã được mở lại
                String title = "🔄 Mở lại phiên điểm danh: " + course.getName();
                // Nội dung thông báo đẩy nêu tên giảng viên và số phút mở lại
                String body = "Giảng viên " + (lecturer != null ? lecturer.getName() : "") + " đã mở lại phiên điểm danh (" + duration + " phút).";
                // Dữ liệu đính kèm (payload) giúp ứng dụng nhận diện sự kiện mở phiên và điều hướng
                java.util.Map<String, String> data = java.util.Map.of(
                        "type", "SESSION_OPENED",
                        "sessionId", session.getId().toString(),
                        "courseId", course.getId().toString()
                );
                notificationService.sendToUsers(studentIds, "SESSION_OPENED", title, body, data);
            }
        } catch (Exception ex) {
            // Log nhưng không làm gián đoạn
        }

        return toResponse(session);
    }

    /**
     * Lấy thông tin chi tiết của một phiên điểm danh theo mã phiên.
     * Nhận vào chuỗi sessionId; trước tiên đồng bộ trạng thái các phiên hết hạn, sau đó tìm kiếm phiên
     * trong cơ sở dữ liệu (ném ResourceNotFoundException nếu không tồn tại) và chuyển đổi sang SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse getSession(String sessionId) {
        checkAndUpdateExpiredSessions();
        // Mã định dạng số Long của phiên điểm danh được phân tích từ chuỗi sessionId
        Long sid = parseLong(sessionId);
        // Thực thể phiên điểm danh lấy từ cơ sở dữ liệu theo sid
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }
        return toResponse(session);
    }

    /**
     * Đóng phiên điểm danh theo mã phiên mà không truyền mã giảng viên kiểm tra riêng.
     * Nhận vào chuỗi sessionId và gọi hàm nạp chồng closeSession(sessionId, null), trả về SessionResponse đã cập nhật.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse closeSession(String sessionId) {
        return closeSession(sessionId, null);
    }

    /**
     * Đóng hoặc kết thúc sớm một phiên điểm danh có kiểm tra quyền sở hữu của giảng viên.
     * Nhận vào sessionId và lecturerId; tìm kiếm phiên trong DB, xác thực quyền giảng viên (nếu có truyền lecturerId),
     * sau đó nếu phiên đang ACTIVE và chưa từng gia hạn thì chuyển sang EXPIRED (hoặc CLOSED nếu ngoài khung giờ mở lại)
     * để giảng viên vẫn còn cơ hội gia hạn cho sinh viên đi trễ, ngược lại chuyển hẳn sang CLOSED, lưu DB và trả về SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public SessionResponse closeSession(String sessionId, String lecturerId) {
        // Mã định dạng số Long của phiên điểm danh cần đóng
        Long sid = parseLong(sessionId);
        // Thực thể phiên điểm danh truy vấn từ cơ sở dữ liệu theo sid
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        if (lecturerId != null && !lecturerId.isBlank()) {
            // Mã định dạng số Long của giảng viên yêu cầu đóng phiên
            Long lecId = parseLong(lecturerId);
            // Cờ xác định giảng viên có phải người tạo phiên điểm danh này hay không
            boolean isSessionOwner = session.getLecturer() != null && session.getLecturer().getId().equals(lecId);
            // Cờ xác định giảng viên có phải người phụ trách lớp học phần của phiên này hay không
            boolean isCourseOwner = session.getCourse() != null && session.getCourse().getLecturer() != null
                    && session.getCourse().getLecturer().getId().equals(lecId);
            if (!isSessionOwner && !isCourseOwner) {
                throw new org.springframework.security.access.AccessDeniedException("Bạn không có quyền đóng phiên điểm danh của giảng viên khác!");
            }
        }

        // Mốc thời gian hiện tại ghi nhận lúc kết thúc/hết hạn phiên điểm danh
        Instant now = courseLessonService.nowInstant();
        if (session.getStatus() == SessionStatus.ACTIVE && session.getReopenedAt() == null) {
            session.setOriginalExpiredAt(now);
            session.setEndedAt(now);
            session.setQrExpiresAt(now);
            session.setStatus(SessionStatus.EXPIRED);
            if (!courseLessonService.canSessionReopenWithinLesson(session, now)) {
                session.setStatus(SessionStatus.CLOSED);
            }
        } else {
            session.setStatus(SessionStatus.CLOSED);
            session.setEndedAt(now);
            session.setQrExpiresAt(now);
        }
        session = sessionRepository.save(session);
        if (redisQrSessionCacheService != null) {
            redisQrSessionCacheService.evictActiveSession(session);
        }
        if (cacheInvalidationService != null && session.getCourse() != null) {
            cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
            cacheInvalidationService.evictCourseLessonCaches(session.getCourse().getId());
        }

        return toResponse(session);
    }

    /**
     * Lấy danh sách tất cả phiên điểm danh của một giảng viên (hàm bí danh gọi sang getSessionsByLecturer).
     * Nhận vào mã giảng viên lecturerId và trả về danh sách các đối tượng SessionResponse tương ứng.
     *
     * @author baodang96
     */
    @Transactional
    public List<SessionResponse> getSessionsForLecturer(String lecturerId) {
        return getSessionsByLecturer(lecturerId);
    }

    /**
     * Lấy danh sách toàn bộ các phiên điểm danh đang mở (gồm trạng thái ACTIVE và REOPENED).
     * Cập nhật trạng thái các phiên hết hạn trước, sau đó truy vấn và gộp hai danh sách ACTIVE cùng REOPENED,
     * ánh xạ từng thực thể sang SessionResponse rồi trả về kết quả.
     *
     * @author baodang96
     */
    @Transactional
    public List<SessionResponse> getActiveSessions() {
        checkAndUpdateExpiredSessions();
        // Danh sách các phiên điểm danh đang hoạt động lần đầu (ACTIVE)
        List<ClassSession> active = sessionRepository.findByStatus(SessionStatus.ACTIVE);
        // Danh sách các phiên điểm danh đang mở lại cho sinh viên đi trễ (REOPENED)
        List<ClassSession> reopened = sessionRepository.findByStatus(SessionStatus.REOPENED);
        // Danh sách tổng hợp toàn bộ các phiên điểm danh hiện đang cho phép quét mã
        List<ClassSession> combined = new ArrayList<>(active);
        combined.addAll(reopened);
        return combined.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách các phiên điểm danh do một giảng viên tạo, sắp xếp giảm dần theo thời gian bắt đầu.
     * Nhận vào chuỗi lecturerId; cập nhật các phiên hết hạn trước, chuyển đổi ID sang Long (trả về danh sách rỗng nếu không hợp lệ),
     * truy vấn DB và chuyển đổi sang danh sách SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public List<SessionResponse> getSessionsByLecturer(String lecturerId) {
        checkAndUpdateExpiredSessions();
        // Mã định dạng số Long của giảng viên dùng để lọc danh sách phiên điểm danh
        Long lecId = parseLong(lecturerId);
        if (lecId == null) return Collections.emptyList();
        return sessionRepository.findByLecturerIdOrderByStartedAtDesc(lecId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách tất cả các phiên điểm danh trong hệ thống, sắp xếp mới nhất lên đầu.
     * Đồng bộ trạng thái hết hạn của các phiên trước khi truy vấn toàn bộ từ cơ sở dữ liệu và chuyển sang danh sách SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public List<SessionResponse> getAllSessions() {
        checkAndUpdateExpiredSessions();
        return sessionRepository.findAllByOrderByStartedAtDesc().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách các phiên điểm danh thuộc về một lớp học phần cụ thể, sắp xếp giảm dần theo thời gian bắt đầu.
     * Nhận vào chuỗi classGroupId; đồng bộ trạng thái hết hạn, phân tích ID lớp học phần sang Long
     * (trả về danh sách rỗng nếu ID không hợp lệ), truy vấn DB và ánh xạ sang danh sách SessionResponse.
     *
     * @author baodang96
     */
    @Transactional
    public List<SessionResponse> getSessionsByClassGroup(String classGroupId) {
        checkAndUpdateExpiredSessions();
        // Mã định dạng số Long của lớp học phần cần lấy lịch sử phiên điểm danh
        Long cid = parseLong(classGroupId);
        if (cid == null) return Collections.emptyList();
        return sessionRepository.findByCourseIdOrderByStartedAtDesc(cid).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    /**
     * Sinh mã PIN gồm 6 chữ số cố định từ chuỗi qrToken để hỗ trợ điểm danh thủ công bằng mã PIN.
     * Nhận vào chuỗi qrToken (trả về "000000" nếu null), tính giá trị tuyệt đối của mã băm hashCode,
     * lấy phần dư cho 1.000.000 và định dạng thành chuỗi 6 chữ số có đệm số 0 ở đầu.
     *
     * @author baodang96
     */
    public static String generatePinFromToken(String qrToken) {
        if (qrToken == null) return "000000";
        // Giá trị nguyên không âm lấy từ trị tuyệt đối mã băm (hashCode) của chuỗi qrToken
        int hash = Math.abs(qrToken.hashCode());
        // Số PIN nằm trong khoảng từ 0 đến 999999 thu được bằng phép chia lấy dư
        int pin = hash % 1000000;
        return String.format("%06d", pin);
    }

    /**
     * Tìm kiếm phiên điểm danh dựa trên chuỗi mã QR quét được (hỗ trợ URL chứa tham số token=), mã token gốc hoặc mã PIN (tiền tố PIN_).
     * Nhận vào chuỗi qrToken; cập nhật trạng thái phiên hết hạn trước, làm sạch chuỗi đầu vào, tách tham số token nếu là URL;
     * nếu chuỗi bắt đầu bằng "PIN_" thì đối chiếu mã PIN 6 số với các phiên đang ACTIVE/REOPENED,
     * ngược lại truy vấn trực tiếp theo qrToken trong DB và trả về thực thể ClassSession tìm được.
     *
     * @author baodang96
     */
    public ClassSession findByQrToken(String qrToken) {
        checkAndUpdateExpiredSessions();
        if (qrToken == null || qrToken.trim().isEmpty()) {
            throw new ResourceNotFoundException("Mã QR không được để trống");
        }

        if (dynamicQrTokenService != null) {
            DynamicQrTokenService.ParsedQrInput parsed = dynamicQrTokenService.parseInput(qrToken);
            if (parsed.pin()) {
                String targetPin = parsed.token().substring(4).replaceAll("\\s+", "");
                if (redisQrSessionCacheService != null) {
                    var cachedTokenOpt = redisQrSessionCacheService.resolveQrTokenByPin(targetPin);
                    if (cachedTokenOpt.isPresent()) {
                        var byToken = sessionRepository.findByQrToken(cachedTokenOpt.get());
                        if (byToken.isPresent()
                                && (byToken.get().getStatus() == SessionStatus.ACTIVE || byToken.get().getStatus() == SessionStatus.REOPENED)) {
                            return byToken.get();
                        }
                    }
                }
                return sessionRepository.findAll().stream()
                        .filter(s -> s.getStatus() == SessionStatus.ACTIVE || s.getStatus() == SessionStatus.REOPENED)
                        .filter(s -> generatePinFromToken(s.getQrToken()).equals(targetPin))
                        .findFirst()
                        .orElseThrow(() -> new SessionExpiredException("Mã PIN không đúng hoặc phiên điểm danh đã đóng"));
            }
            if (parsed.token().isEmpty()) {
                throw new ResourceNotFoundException("Mã QR hoặc PIN không hợp lệ");
            }
            ClassSession session = null;
            if (redisQrSessionCacheService != null) {
                var cached = redisQrSessionCacheService.getCachedSessionByToken(parsed.token());
                if (cached.isPresent()) {
                    session = sessionRepository.findById(cached.get().sessionId()).orElse(null);
                }
            }
            if (session == null) {
                session = sessionRepository.findByQrToken(parsed.token())
                        .orElseThrow(() -> new ResourceNotFoundException("Mã QR hoặc PIN không hợp lệ"));
                if (redisQrSessionCacheService != null
                        && (session.getStatus() == SessionStatus.ACTIVE || session.getStatus() == SessionStatus.REOPENED)) {
                    redisQrSessionCacheService.cacheActiveSession(session, courseLessonService.nowInstant());
                }
            }
            // Kiểm tra chữ ký động & độ trễ khung thời gian {0, 1}
            if (parsed.hasDynamicParams() || dynamicQrTokenService.isRequireDynamicSignature()) {
                dynamicQrTokenService.verifySlotAndSignature(
                        session.getQrToken(),
                        parsed.slot(),
                        parsed.signature(),
                        courseLessonService.nowInstant()
                );
            }
            return session;
        }

        // Fallback khi chạy unit test không tiêm DynamicQrTokenService
        String cleanToken = qrToken.trim();
        if (cleanToken.contains("token=")) {
            String[] parts = cleanToken.split("token=");
            if (parts.length > 1) {
                cleanToken = parts[1].split("&")[0].split("#")[0];
            }
        }
        if (cleanToken.startsWith("PIN_")) {
            String targetPin = cleanToken.substring(4).replaceAll("\\s+", "");
            return sessionRepository.findAll().stream()
                    .filter(s -> s.getStatus() == SessionStatus.ACTIVE || s.getStatus() == SessionStatus.REOPENED)
                    .filter(s -> generatePinFromToken(s.getQrToken()).equals(targetPin))
                    .findFirst()
                    .orElseThrow(() -> new SessionExpiredException("Mã PIN không đúng hoặc phiên điểm danh đã đóng"));
        }
        String finalToken = cleanToken;
        return sessionRepository.findByQrToken(finalToken)
                .orElseThrow(() -> new ResourceNotFoundException("Mã QR hoặc PIN không hợp lệ"));
    }

    /**
     * Tạo chuỗi nội dung QR đã ký chữ ký động (token=...&slot=...&sig=...) cho phiên điểm danh.
     */
    public String getSignedQrPayload(String sessionId) {
        SessionResponse session = getSession(sessionId);
        if (dynamicQrTokenService != null && session.getQrToken() != null) {
            return dynamicQrTokenService.buildSignedQrPayload(session.getQrToken(), courseLessonService.nowInstant());
        }
        return session.getQrToken();
    }

    /**
     * Kiểm tra tính hợp lệ và còn hiệu lực của phiên điểm danh trước khi ghi nhận lượt điểm danh của sinh viên.
     * Nhận vào thực thể ClassSession; nếu phiên đã CLOSED thì báo lỗi kết thúc; nếu thời điểm hiện tại đã vượt quá
     * qrExpiresAt thì cập nhật trạng thái phiên sang EXPIRED (hoặc CLOSED nếu là phiên mở lại), lưu DB và ném SessionExpiredException;
     * đồng thời đảm bảo trạng thái phiên phải là ACTIVE hoặc REOPENED.
     *
     * @author baodang96
     */
    public void validateSessionForAttendance(ClassSession session) {
        if (session.getStatus() == SessionStatus.CLOSED) {
            throw new SessionExpiredException("Phiên điểm danh đã kết thúc");
        }
        if (session.getQrExpiresAt().isBefore(courseLessonService.nowInstant())) {
            if (session.getStatus() == SessionStatus.REOPENED) {
                session.setStatus(SessionStatus.CLOSED);
            } else {
                session.setStatus(SessionStatus.EXPIRED);
                if (session.getOriginalExpiredAt() == null) {
                    session.setOriginalExpiredAt(session.getQrExpiresAt());
                }
            }
            if (session.getEndedAt() == null) {
                session.setEndedAt(session.getQrExpiresAt());
            }
            sessionRepository.save(session);
            throw new SessionExpiredException("Mã QR điểm danh đã hết hạn");
        }
        if (session.getStatus() != SessionStatus.ACTIVE && session.getStatus() != SessionStatus.REOPENED) {
            throw new SessionExpiredException("Phiên điểm danh không còn hoạt động");
        }
    }

    /**
     * Chuyển đổi thực thể ClassSession sang đối tượng DTO SessionResponse để trả về cho tầng giao diện/API.
     * Nhận vào đối tượng ClassSession; sao chép thông tin định danh phiên, lớp học phần, môn học, giảng viên,
     * thời gian, mã QR, trạng thái, cấu hình vị trí địa lý, đếm số lượng sinh viên đã điểm danh hợp lệ và tổng sĩ số lớp,
     * kiểm tra khả năng mở lại phiên cũng như thông tin chi tiết tiết học/buổi học (nếu có), rồi trả về SessionResponse.
     *
     * @author baodang96
     */
    private SessionResponse toResponse(ClassSession session) {
        // Đối tượng DTO phản hồi chứa đầy đủ thông tin chi tiết của phiên điểm danh
        SessionResponse response = new SessionResponse();
        response.setId(session.getId() != null ? session.getId().toString() : null);
        response.setClassGroupId(session.getCourse() != null && session.getCourse().getId() != null ? session.getCourse().getId().toString() : null);
        response.setClassGroupName(session.getCourse() != null ? session.getCourse().getName() : "");
        response.setCourseName(session.getCourse() != null && session.getCourse().getSubject() != null ? session.getCourse().getSubject().getName() : "");
        response.setCourseCode(session.getCourse() != null && session.getCourse().getSubject() != null ? session.getCourse().getSubject().getCode() : "");
        response.setLecturerId(session.getLecturer() != null && session.getLecturer().getId() != null ? session.getLecturer().getId().toString() : null);
        response.setLecturerName(session.getLecturer() != null ? session.getLecturer().getName() : "");
        response.setStartedAt(session.getStartedAt());
        response.setEndedAt(session.getEndedAt());
        response.setQrToken(session.getQrToken());
        response.setQrExpiresAt(session.getQrExpiresAt());
        response.setStatus(session.getStatus().name());
        response.setAttendanceCount(attendanceRecordRepository.countVerifiedBySessionId(session.getId()));
        response.setEnrolledCount(session.getCourse() != null ? enrollmentRepository.countByCourseId(session.getCourse().getId()) : 0);
        response.setLatitude(session.getLatitude());
        response.setLongitude(session.getLongitude());
        response.setMaxRadiusMeters(session.getMaxRadiusMeters());
        response.setGeofencingEnabled(session.isGeofencingEnabled());
        // Mốc thời gian hiện tại dùng để xác định phiên điểm danh còn có thể mở lại trong buổi học hay không
        Instant now = courseLessonService.nowInstant();
        if (dynamicQrTokenService != null && session.getQrToken() != null) {
            long slot = dynamicQrTokenService.currentSlot(now);
            response.setQrSlot(slot);
            response.setQrSignature(dynamicQrTokenService.signSlot(session.getQrToken(), slot));
            response.setQrRotationSeconds(dynamicQrTokenService.getRotationSeconds());
            response.setQrSlotExpiresInSeconds(dynamicQrTokenService.secondsRemainingInSlot(now));
        }
        response.setCanReopen(courseLessonService.canSessionReopenWithinLesson(session, now));
        response.setReopenedAt(session.getReopenedAt());
        response.setHasReopened(session.getReopenedAt() != null);
        if (session.getLesson() != null) {
            // Thực thể buổi học gắn liền với phiên điểm danh hiện tại
            com.example.attendance.entity.CourseLesson l = session.getLesson();
            response.setLessonId(l.getId());
            response.setLessonOrder(l.getLessonOrder());
            response.setLessonDate(l.getLessonDate() != null ? l.getLessonDate().toString() : null);
            response.setStartPeriod(l.getStartPeriod());
            response.setEndPeriod(l.getEndPeriod());
            // Thông tin tiết học bắt đầu của buổi học để lấy giờ vào học định dạng HH:mm
            com.example.attendance.entity.StudyPeriod sp = courseLessonService.getStudyPeriod(l.getStartPeriod());
            // Thông tin tiết học kết thúc của buổi học để lấy giờ tan học định dạng HH:mm
            com.example.attendance.entity.StudyPeriod ep = courseLessonService.getStudyPeriod(l.getEndPeriod());
            if (sp != null) response.setLessonStartTime(sp.getStartTime().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")));
            if (ep != null) response.setLessonEndTime(ep.getEndTime().format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")));
        }
        return response;
    }
}
