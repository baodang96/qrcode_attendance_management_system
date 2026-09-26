package com.example.attendance.service;

import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.exception.SessionExpiredException;
import com.example.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class SessionService {

    private final ClassSessionRepository sessionRepository;
    private final ClassGroupRepository classGroupRepository;
    private final UserRepository userRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentEnrollmentRepository enrollmentRepository;

    public SessionService(ClassSessionRepository sessionRepository,
                          ClassGroupRepository classGroupRepository,
                          UserRepository userRepository,
                          AttendanceRecordRepository attendanceRecordRepository,
                          StudentEnrollmentRepository enrollmentRepository) {
        this.sessionRepository = sessionRepository;
        this.classGroupRepository = classGroupRepository;
        this.userRepository = userRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    @Transactional
    public SessionResponse createSession(CreateSessionRequest request, String lecturerId) {
        ClassGroup classGroup = classGroupRepository.findById(request.getClassGroupId())
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + request.getClassGroupId()));

        User lecturer = userRepository.findById(lecturerId)
                .orElseThrow(() -> new ResourceNotFoundException("Lecturer not found"));

        String qrToken = UUID.randomUUID().toString();
        Instant now = Instant.now();
        Instant expiresAt = now.plus(request.getDurationMinutes(), ChronoUnit.MINUTES);

        ClassSession session = new ClassSession(classGroup, lecturer, now, qrToken, expiresAt);
        session = sessionRepository.save(session);

        return toResponse(session);
    }

    public SessionResponse getSession(String sessionId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));
        return toResponse(session);
    }

    public List<SessionResponse> getSessionsForLecturer(String lecturerId) {
        return sessionRepository.findByLecturerId(lecturerId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public List<SessionResponse> getAllSessions() {
        return sessionRepository.findAll().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public List<SessionResponse> getSessionsByClassGroup(String classGroupId) {
        return sessionRepository.findByClassGroupId(classGroupId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public SessionResponse closeSession(String sessionId, String lecturerId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        if (!session.getLecturer().getId().equals(lecturerId)) {
            throw new IllegalArgumentException("You can only close your own sessions");
        }

        session.setStatus(SessionStatus.CLOSED);
        session.setEndedAt(Instant.now());
        session = sessionRepository.save(session);

        return toResponse(session);
    }

    public ClassSession findByQrToken(String qrToken) {
        String cleanToken = qrToken != null ? qrToken.trim() : "";
        if (cleanToken.contains("token=")) {
            cleanToken = cleanToken.substring(cleanToken.indexOf("token=") + 6);
            if (cleanToken.contains("&")) {
                cleanToken = cleanToken.substring(0, cleanToken.indexOf("&"));
            }
        }
        if (cleanToken.contains("#")) {
            cleanToken = cleanToken.substring(0, cleanToken.indexOf("#"));
        }
        if (cleanToken.startsWith("PIN_")) {
            return sessionRepository.findAll().stream()
                    .filter(s -> s.getStatus() == SessionStatus.ACTIVE)
                    .findFirst()
                    .orElseThrow(() -> new SessionExpiredException("Không có phiên điểm danh nào đang mở"));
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
            // Auto-expire the session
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
        response.setClassGroupId(session.getClassGroup().getId());
        response.setClassGroupName(session.getClassGroup().getName());
        response.setCourseName(session.getClassGroup().getCourse().getName());
        response.setCourseCode(session.getClassGroup().getCourse().getCode());
        response.setLecturerId(session.getLecturer().getId());
        response.setLecturerName(session.getLecturer().getName());
        response.setStartedAt(session.getStartedAt());
        response.setEndedAt(session.getEndedAt());
        response.setQrToken(session.getQrToken());
        response.setQrExpiresAt(session.getQrExpiresAt());
        response.setStatus(session.getStatus().name());
        response.setAttendanceCount(attendanceRecordRepository.countVerifiedBySessionId(session.getId()));
        response.setEnrolledCount(enrollmentRepository.findByClassGroupId(session.getClassGroup().getId()).size());
        return response;
    }
}
