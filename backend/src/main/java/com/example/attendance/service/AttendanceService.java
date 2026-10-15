package com.example.attendance.service;

import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.DuplicateAttendanceException;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import com.example.attendance.util.GeoUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final UserRepository userRepository;
    private final SessionService sessionService;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final ClassSessionRepository sessionRepository;
    private final AttendanceScoreService scoreService;

    public AttendanceService(AttendanceRecordRepository attendanceRecordRepository,
                             UserRepository userRepository,
                             SessionService sessionService,
                             StudentEnrollmentRepository enrollmentRepository,
                             ClassSessionRepository sessionRepository,
                             AttendanceScoreService scoreService) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
        this.sessionService = sessionService;
        this.enrollmentRepository = enrollmentRepository;
        this.sessionRepository = sessionRepository;
        this.scoreService = scoreService;
    }

    /**
     * Records attendance for a student using a QR token without GPS coordinates.
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId) {
        return recordAttendance(qrToken, studentId, null, null);
    }

    /**
     * Records attendance for a student using a QR token and device GPS coordinates.
     * Validates the session is active, the QR hasn't expired, geofencing (if enabled),
     * and that the student hasn't already submitted.
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId, Double studentLat, Double studentLon) {
        // Find session by QR token
        ClassSession session = sessionService.findByQrToken(qrToken);

        // Validate session is active and QR not expired
        sessionService.validateSessionForAttendance(session);

        // Validate student is enrolled in this class group
        if (!enrollmentRepository.existsByClassGroupIdAndStudentId(session.getClassGroup().getId(), studentId)) {
            throw new IllegalArgumentException("Bạn không thuộc lớp học này, không thể điểm danh");
        }

        // Geofencing GPS check
        Double distanceMeters = null;
        if (session.isGeofencingEnabled()) {
            if (studentLat == null || studentLon == null) {
                throw new IllegalArgumentException("Phiên điểm danh này yêu cầu bật GPS. Vui lòng bật định vị trên thiết bị để điểm danh.");
            }
            distanceMeters = GeoUtils.haversineDistance(
                    session.getLatitude(), session.getLongitude(),
                    studentLat, studentLon
            );
            if (distanceMeters > session.getMaxRadiusMeters()) {
                throw new IllegalArgumentException(String.format(
                        "Bạn đang ở ngoài khu vực phòng học (khoảng cách: %.0fm, bán kính cho phép: %.0fm). Vui lòng di chuyển vào phòng học để điểm danh.",
                        distanceMeters, session.getMaxRadiusMeters()
                ));
            }
        }

        // Check for duplicate
        if (attendanceRecordRepository.existsBySessionIdAndStudentId(session.getId(), studentId)) {
            throw new DuplicateAttendanceException("Attendance already recorded for this session");
        }

        // Fetch student
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));

        // Create attendance record
        AttendanceRecord record = new AttendanceRecord(session, student, VerificationStatus.VERIFIED);
        if (studentLat != null && studentLon != null) {
            record.setLatitude(studentLat);
            record.setLongitude(studentLon);
            record.setDistanceMeters(distanceMeters);
        }
        record = attendanceRecordRepository.save(record);

        // Recalculate score if feature enabled
        try {
            scoreService.calculateScoresForSession(session.getId());
        } catch (Exception e) {
            // Ignore if scoring not configured
        }

        return toResponse(record, "Attendance recorded successfully");
    }

    public List<AttendanceResponse> getAttendanceForSession(String sessionId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        var enrollments = enrollmentRepository.findByClassGroupId(session.getClassGroup().getId());
        List<AttendanceRecord> existingRecords = attendanceRecordRepository.findBySessionId(sessionId);

        return enrollments.stream().map(enrollment -> {
            User student = enrollment.getStudent();
            var existingRecordOpt = existingRecords.stream()
                    .filter(r -> r.getStudent().getId().equals(student.getId()))
                    .findFirst();

            if (existingRecordOpt.isPresent()) {
                return toResponse(existingRecordOpt.get(), null);
            } else {
                AttendanceResponse resp = new AttendanceResponse();
                resp.setId("absent-" + student.getId());
                resp.setSessionId(sessionId);
                resp.setStudentId(student.getId());
                resp.setStudentName(student.getName());
                resp.setStudentEmail(student.getEmail());
                resp.setScannedAt(null);
                resp.setVerificationStatus("REJECTED");
                resp.setNote("Vắng mặt");
                return resp;
            }
        }).collect(Collectors.toList());
    }

    @Transactional
    public AttendanceResponse updateAttendanceRecord(String sessionId, String studentId, String statusStr, String note) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));

        VerificationStatus status;
        try {
            status = VerificationStatus.valueOf(statusStr.toUpperCase());
        } catch (Exception e) {
            status = VerificationStatus.VERIFIED;
        }

        var recordOpt = attendanceRecordRepository.findBySessionIdAndStudentId(sessionId, studentId);
        AttendanceRecord record;
        if (recordOpt.isPresent()) {
            record = recordOpt.get();
            record.setVerificationStatus(status);
            record.setNote(note);
        } else {
            record = new AttendanceRecord(session, student, status);
            record.setNote(note);
        }

        record = attendanceRecordRepository.save(record);

        // Recalculate score if feature enabled
        try {
            scoreService.calculateScoresForSession(sessionId);
        } catch (Exception e) {
            // Ignore if scoring not configured
        }

        return toResponse(record, "Attendance updated successfully");
    }

    public List<AttendanceResponse> getAttendanceForStudent(String studentId) {
        return attendanceRecordRepository.findByStudentIdOrderByScannedAtDesc(studentId).stream()
                .map(record -> toResponse(record, null))
                .collect(Collectors.toList());
    }

    private AttendanceResponse toResponse(AttendanceRecord record, String message) {
        AttendanceResponse response = new AttendanceResponse();
        response.setId(record.getId());
        response.setSessionId(record.getSession().getId());
        response.setStudentId(record.getStudent().getId());
        response.setStudentName(record.getStudent().getName());
        response.setStudentEmail(record.getStudent().getEmail());
        response.setScannedAt(record.getScannedAt());
        response.setVerificationStatus(record.getVerificationStatus().name());
        response.setNote(record.getNote());
        response.setMessage(message);
        response.setLatitude(record.getLatitude());
        response.setLongitude(record.getLongitude());
        response.setDistanceMeters(record.getDistanceMeters());
        return response;
    }
}
