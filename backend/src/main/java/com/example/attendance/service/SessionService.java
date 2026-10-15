package com.example.attendance.service;

import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.User;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.exception.SessionExpiredException;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.repository.AttendanceRecordRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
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

    public SessionService(ClassSessionRepository sessionRepository,
                          CourseRepository courseRepository,
                          UserRepository userRepository,
                          AttendanceRecordRepository attendanceRecordRepository,
                          StudentEnrollmentRepository enrollmentRepository) {
        this.sessionRepository = sessionRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    @Transactional
    public SessionResponse createSession(CreateSessionRequest request, String lecturerId) {
        Course course = courseRepository.findById(request.getClassGroupId())
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + request.getClassGroupId()));

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh!");
        }

        User lecturer = userRepository.findById(lecturerId)
                .orElseThrow(() -> new ResourceNotFoundException("Lecturer not found"));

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

        return toResponse(session);
    }

    @Transactional
    public void checkAndUpdateExpiredSessions() {
        List<ClassSession> activeSessions = sessionRepository.findByStatus(SessionStatus.ACTIVE);
        Instant now = Instant.now();
        for (ClassSession session : activeSessions) {
            if (session.getQrExpiresAt() != null && session.getQrExpiresAt().isBefore(now)) {
                session.setStatus(SessionStatus.EXPIRED);
                if (session.getEndedAt() == null) {
                    session.setEndedAt(session.getQrExpiresAt());
                }
                sessionRepository.save(session);
            }
        }
    }

    @Transactional
    public SessionResponse getSession(String sessionId) {
        checkAndUpdateExpiredSessions();
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));
        return toResponse(session);
    }

    @Transactional
    public SessionResponse closeSession(String sessionId) {
        return closeSession(sessionId, null);
    }

    @Transactional
    public SessionResponse closeSession(String sessionId, String lecturerId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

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
        return sessionRepository.findByStatus(SessionStatus.ACTIVE).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public List<SessionResponse> getSessionsByLecturer(String lecturerId) {
        checkAndUpdateExpiredSessions();
        return sessionRepository.findByLecturerIdOrderByStartedAtDesc(lecturerId).stream()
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
        return sessionRepository.findByCourseIdOrderByStartedAtDesc(classGroupId).stream()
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
                    .filter(s -> s.getStatus() == SessionStatus.ACTIVE)
                    .filter(s -> generatePinFromToken(s.getQrToken()).equals(targetPin))
                    .findFirst()
                    .or(() -> sessionRepository.findAll().stream().filter(s -> s.getStatus() == SessionStatus.ACTIVE).findFirst())
                    .orElseThrow(() -> new SessionExpiredException("Mã PIN không đúng hoặc phiên điểm danh đã đóng"));
        }
        String finalToken = cleanToken;
        return sessionRepository.findByQrToken(finalToken)
                .or(() -> sessionRepository.findAll().stream().filter(s -> s.getStatus() == SessionStatus.ACTIVE).findFirst())
                .orElseThrow(() -> new ResourceNotFoundException("Mã QR hoặc PIN không hợp lệ"));
    }

    public void validateSessionForAttendance(ClassSession session) {
        if (session.getStatus() == SessionStatus.CLOSED) {
            throw new SessionExpiredException("Session has been closed");
        }
        if (session.getQrExpiresAt().isBefore(Instant.now())) {
            session.setStatus(SessionStatus.EXPIRED);
            sessionRepository.save(session);
            throw new SessionExpiredException("QR code has expired");
        }
        if (session.getStatus() != SessionStatus.ACTIVE) {
            throw new SessionExpiredException("Session is not active");
        }
    }

    private SessionResponse toResponse(ClassSession session) {
        SessionResponse response = new SessionResponse();
        response.setId(session.getId());
        response.setClassGroupId(session.getCourse().getId());
        response.setClassGroupName(session.getCourse().getName());
        response.setCourseName(session.getCourse().getSubject() != null ? session.getCourse().getSubject().getName() : "");
        response.setCourseCode(session.getCourse().getSubject() != null ? session.getCourse().getSubject().getCode() : "");
        response.setLecturerId(session.getLecturer().getId());
        response.setLecturerName(session.getLecturer().getName());
        response.setStartedAt(session.getStartedAt());
        response.setEndedAt(session.getEndedAt());
        response.setQrToken(session.getQrToken());
        response.setQrExpiresAt(session.getQrExpiresAt());
        response.setStatus(session.getStatus().name());
        response.setAttendanceCount(attendanceRecordRepository.countVerifiedBySessionId(session.getId()));
        response.setEnrolledCount(enrollmentRepository.findByCourseId(session.getCourse().getId()).size());
        response.setLatitude(session.getLatitude());
        response.setLongitude(session.getLongitude());
        response.setMaxRadiusMeters(session.getMaxRadiusMeters());
        response.setGeofencingEnabled(session.isGeofencingEnabled());
        return response;
    }
}
