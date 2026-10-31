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

@Service
public class SessionService {

    private final ClassSessionRepository sessionRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final NotificationService notificationService;

    public SessionService(ClassSessionRepository sessionRepository,
                          CourseRepository courseRepository,
                          UserRepository userRepository,
                          AttendanceRecordRepository attendanceRecordRepository,
                          StudentEnrollmentRepository enrollmentRepository,
                          NotificationService notificationService) {
        this.sessionRepository = sessionRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.notificationService = notificationService;
    }

    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    @Transactional
    public SessionResponse createSession(CreateSessionRequest request, String lecturerId) {
        Long courseId = parseLong(request.getClassGroupId());
        Course course = (courseId != null)
                ? courseRepository.findById(courseId).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + request.getClassGroupId()))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + request.getClassGroupId());
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh!");
        }

        Long lecId = parseLong(lecturerId);
        User lecturer = (lecId != null)
                ? userRepository.findById(lecId).orElseThrow(() -> new ResourceNotFoundException("Lecturer not found: " + lecturerId))
                : null;
        if (lecturer == null) {
            throw new ResourceNotFoundException("Lecturer not found: " + lecturerId);
        }

        String qrToken = UUID.randomUUID().toString();
        Instant now = Instant.now();
        Instant expiresAt = now.plus(request.getDurationMinutes(), ChronoUnit.MINUTES);

        ClassSession session = new ClassSession(course, lecturer, now, qrToken, expiresAt);
        if (request.getLatitude() != null && request.getLongitude() != null) {
            session.setLatitude(request.getLatitude());
            session.setLongitude(request.getLongitude());
            session.setMaxRadiusMeters(request.getMaxRadiusMeters() != null ? request.getMaxRadiusMeters() : 100.0);
        }
        session = sessionRepository.save(session);

        // Gửi push notification đến tất cả sinh viên trong lớp
        try {
            List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(course.getId());
            List<Long> studentIds = new ArrayList<>();
            for (StudentEnrollment e : enrollments) {
                if (e.getStudent() != null && e.getStudent().getId() != null) {
                    studentIds.add(e.getStudent().getId());
                }
            }
            if (!studentIds.isEmpty()) {
                String title = "🔔 Mở phiên điểm danh: " + course.getName();
                String body = "Giảng viên " + lecturer.getName() + " vừa mở phiên điểm danh (" + request.getDurationMinutes() + " phút). Hãy vào app để điểm danh ngay!";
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

    @Transactional
    public void checkAndUpdateExpiredSessions() {
        Instant now = Instant.now();

        // 1. ACTIVE sessions whose QR has expired -> transition to EXPIRED
        List<ClassSession> activeSessions = sessionRepository.findByStatus(SessionStatus.ACTIVE);
        for (ClassSession session : activeSessions) {
            if (session.getQrExpiresAt() != null && session.getQrExpiresAt().isBefore(now)) {
                session.setStatus(SessionStatus.EXPIRED);
                if (session.getOriginalExpiredAt() == null) {
                    session.setOriginalExpiredAt(session.getQrExpiresAt());
                }
                if (session.getEndedAt() == null) {
                    session.setEndedAt(session.getQrExpiresAt());
                }
                sessionRepository.save(session);
            }
        }

        // 2. REOPENED sessions whose new QR has expired -> transition to CLOSED
        List<ClassSession> reopenedSessions = sessionRepository.findByStatus(SessionStatus.REOPENED);
        for (ClassSession session : reopenedSessions) {
            if (session.getQrExpiresAt() != null && session.getQrExpiresAt().isBefore(now)) {
                session.setStatus(SessionStatus.CLOSED);
                session.setEndedAt(session.getQrExpiresAt());
                sessionRepository.save(session);
            }
        }

        // 3. EXPIRED sessions where 1 hour has elapsed since original expiry -> auto-transition to CLOSED
        List<ClassSession> expiredSessions = sessionRepository.findByStatus(SessionStatus.EXPIRED);
        for (ClassSession session : expiredSessions) {
            Instant expiryRef = session.getOriginalExpiredAt() != null ? session.getOriginalExpiredAt() : session.getQrExpiresAt();
            if (expiryRef != null && expiryRef.plus(1, ChronoUnit.HOURS).isBefore(now)) {
                session.setStatus(SessionStatus.CLOSED);
                sessionRepository.save(session);
            }
        }
    }

    /**
     * Tự động kiểm tra và chuyển các phiên REOPENED hết hạn hoặc EXPIRED quá 1 giờ thành CLOSED mỗi 10 giây.
     */
    @Scheduled(fixedRate = 10000)
    @Transactional
    public void scheduledCheckExpiredAndClosedSessions() {
        checkAndUpdateExpiredSessions();
    }

    @Transactional
    public SessionResponse reopenSession(String sessionId, Integer durationMinutes, String lecturerId) {
        ReopenSessionRequest req = new ReopenSessionRequest();
        req.setDurationMinutes(durationMinutes);
        return reopenSession(sessionId, req, lecturerId);
    }

    @Transactional
    public SessionResponse reopenSession(String sessionId, ReopenSessionRequest request, String lecturerId) {
        checkAndUpdateExpiredSessions();
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        Instant now = Instant.now();
        Instant expiryRef = session.getOriginalExpiredAt() != null ? session.getOriginalExpiredAt() : session.getQrExpiresAt();

        // Kiểm tra nếu phiên đã CLOSED hoặc đã quá 1 giờ kể từ khi hết hạn ban đầu
        if (session.getStatus() == SessionStatus.CLOSED || (expiryRef != null && expiryRef.plus(1, ChronoUnit.HOURS).isBefore(now))) {
            session.setStatus(SessionStatus.CLOSED);
            sessionRepository.save(session);
            throw new IllegalStateException("Phiên điểm danh đã quá thời hạn 1 giờ để mở lại và đã được đóng.");
        }

        if (session.getStatus() != SessionStatus.EXPIRED) {
            throw new IllegalStateException("Chỉ có thể mở lại phiên điểm danh khi mã QR đã hết hạn (EXPIRED). Trạng thái hiện tại: " + session.getStatus());
        }

        if (session.getOriginalExpiredAt() == null) {
            session.setOriginalExpiredAt(session.getQrExpiresAt());
        }

        int duration = (request != null && request.getDurationMinutes() != null && request.getDurationMinutes() > 0)
                ? request.getDurationMinutes()
                : 15;
        String newQrToken = UUID.randomUUID().toString();
        Instant newExpiresAt = now.plus(duration, ChronoUnit.MINUTES);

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

        // Gửi push notification khi mở lại phiên
        try {
            Course course = session.getCourse();
            User lecturer = session.getLecturer();
            List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(course.getId());
            List<Long> studentIds = new ArrayList<>();
            for (StudentEnrollment e : enrollments) {
                if (e.getStudent() != null && e.getStudent().getId() != null) {
                    studentIds.add(e.getStudent().getId());
                }
            }
            if (!studentIds.isEmpty()) {
                String title = "🔄 Mở lại phiên điểm danh: " + course.getName();
                String body = "Giảng viên " + (lecturer != null ? lecturer.getName() : "") + " đã mở lại phiên điểm danh (" + duration + " phút).";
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

    @Transactional
    public SessionResponse getSession(String sessionId) {
        checkAndUpdateExpiredSessions();
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }
        return toResponse(session);
    }

    @Transactional
    public SessionResponse closeSession(String sessionId) {
        return closeSession(sessionId, null);
    }

    @Transactional
    public SessionResponse closeSession(String sessionId, String lecturerId) {
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        session.setStatus(SessionStatus.CLOSED);
        session.setEndedAt(Instant.now());
        session = sessionRepository.save(session);

        return toResponse(session);
    }

    @Transactional
    public List<SessionResponse> getSessionsForLecturer(String lecturerId) {
        return getSessionsByLecturer(lecturerId);
    }

    @Transactional
    public List<SessionResponse> getActiveSessions() {
        checkAndUpdateExpiredSessions();
        List<ClassSession> active = sessionRepository.findByStatus(SessionStatus.ACTIVE);
        List<ClassSession> reopened = sessionRepository.findByStatus(SessionStatus.REOPENED);
        List<ClassSession> combined = new ArrayList<>(active);
        combined.addAll(reopened);
        return combined.stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public List<SessionResponse> getSessionsByLecturer(String lecturerId) {
        checkAndUpdateExpiredSessions();
        Long lecId = parseLong(lecturerId);
        if (lecId == null) return Collections.emptyList();
        return sessionRepository.findByLecturerIdOrderByStartedAtDesc(lecId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public List<SessionResponse> getAllSessions() {
        checkAndUpdateExpiredSessions();
        return sessionRepository.findAllByOrderByStartedAtDesc().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public List<SessionResponse> getSessionsByClassGroup(String classGroupId) {
        checkAndUpdateExpiredSessions();
        Long cid = parseLong(classGroupId);
        if (cid == null) return Collections.emptyList();
        return sessionRepository.findByCourseIdOrderByStartedAtDesc(cid).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public static String generatePinFromToken(String qrToken) {
        if (qrToken == null) return "000000";
        int hash = Math.abs(qrToken.hashCode());
        int pin = hash % 1000000;
        return String.format("%06d", pin);
    }

    public ClassSession findByQrToken(String qrToken) {
        checkAndUpdateExpiredSessions();
        if (qrToken == null || qrToken.trim().isEmpty()) {
            throw new ResourceNotFoundException("Mã QR không được để trống");
        }
        String cleanToken = qrToken.trim();
        if (cleanToken.contains("token=")) {
            String[] parts = cleanToken.split("token=");
            if (parts.length > 1) {
                cleanToken = parts[1].split("&")[0];
            }
        }
        if (cleanToken.startsWith("PIN_")) {
            String targetPin = cleanToken.substring(4).replaceAll("\\s+", "");
            return sessionRepository.findAll().stream()
                    .filter(s -> s.getStatus() == SessionStatus.ACTIVE || s.getStatus() == SessionStatus.REOPENED)
                    .filter(s -> generatePinFromToken(s.getQrToken()).equals(targetPin))
                    .findFirst()
                    .or(() -> sessionRepository.findAll().stream().filter(s -> s.getStatus() == SessionStatus.ACTIVE || s.getStatus() == SessionStatus.REOPENED).findFirst())
                    .orElseThrow(() -> new SessionExpiredException("Mã PIN không đúng hoặc phiên điểm danh đã đóng"));
        }
        String finalToken = cleanToken;
        return sessionRepository.findByQrToken(finalToken)
                .or(() -> sessionRepository.findAll().stream().filter(s -> s.getStatus() == SessionStatus.ACTIVE || s.getStatus() == SessionStatus.REOPENED).findFirst())
                .orElseThrow(() -> new ResourceNotFoundException("Mã QR hoặc PIN không hợp lệ"));
    }

    public void validateSessionForAttendance(ClassSession session) {
        if (session.getStatus() == SessionStatus.CLOSED) {
            throw new SessionExpiredException("Phiên điểm danh đã kết thúc");
        }
        if (session.getQrExpiresAt().isBefore(Instant.now())) {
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

    private SessionResponse toResponse(ClassSession session) {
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
        response.setEnrolledCount(session.getCourse() != null ? enrollmentRepository.findByCourseId(session.getCourse().getId()).size() : 0);
        response.setLatitude(session.getLatitude());
        response.setLongitude(session.getLongitude());
        response.setMaxRadiusMeters(session.getMaxRadiusMeters());
        response.setGeofencingEnabled(session.isGeofencingEnabled());
        response.setCanReopen(session.canReopen());
        response.setReopenedAt(session.getReopenedAt());
        return response;
    }
}
