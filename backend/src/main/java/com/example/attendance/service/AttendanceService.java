package com.example.attendance.service;

import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.DuplicateAttendanceException;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import com.example.attendance.util.GeoUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Optional;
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

    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private User resolveStudent(String studentId) {
        Long stdId = parseLong(studentId);
        return (stdId != null ? userRepository.findById(stdId) : Optional.<User>empty())
                .or(() -> userRepository.findByStudentCode(studentId))
                .or(() -> userRepository.findByEmail(studentId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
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
        return recordAttendance(qrToken, studentId, studentLat, studentLon, null);
    }

    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId, Double studentLat, Double studentLon, String deviceId) {
        // Find session by QR token
        ClassSession session = sessionService.findByQrToken(qrToken);

        // Validate session is active and QR not expired
        sessionService.validateSessionForAttendance(session);

        // Fetch student
        User student = resolveStudent(studentId);

        // Validate student is enrolled in this class group
        if (!enrollmentRepository.existsByClassGroupIdAndStudentId(session.getCourse().getId(), student.getId())) {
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

        // Kiểm tra trùng Device ID trong cùng session (Mỗi session chỉ cho phép 1 Device ID điểm danh duy nhất)
        if (deviceId != null && !deviceId.trim().isEmpty()) {
            Optional<AttendanceRecord> existingDeviceRecord = attendanceRecordRepository.findFirstBySessionIdAndDeviceId(session.getId(), deviceId.trim());
            if (existingDeviceRecord.isPresent() && !existingDeviceRecord.get().getStudent().getId().equals(student.getId())) {
                User otherStudent = existingDeviceRecord.get().getStudent();
                String codeSuffix = (otherStudent.getStudentCode() != null && !otherStudent.getStudentCode().isEmpty())
                        ? " - MSSV: " + otherStudent.getStudentCode()
                        : "";
                throw new IllegalArgumentException("Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác (" +
                        otherStudent.getName() + codeSuffix +
                        ") trong buổi học này! Mỗi thiết bị chỉ được phép điểm danh cho 1 tài khoản sinh viên duy nhất.");
            }
        }

        // Check for duplicate
        if (attendanceRecordRepository.existsBySessionIdAndStudentId(session.getId(), student.getId())) {
            throw new DuplicateAttendanceException("Attendance already recorded for this session");
        }

        // Create attendance record
        VerificationStatus verificationStatus = (session.getStatus() == SessionStatus.REOPENED)
                ? VerificationStatus.LATE
                : VerificationStatus.VERIFIED;
        AttendanceRecord record = new AttendanceRecord(session, student, verificationStatus);
        if (studentLat != null && studentLon != null) {
            record.setLatitude(studentLat);
            record.setLongitude(studentLon);
            record.setDistanceMeters(distanceMeters);
        }
        if (deviceId != null && !deviceId.trim().isEmpty()) {
            record.setDeviceId(deviceId.trim());
        }
        record = attendanceRecordRepository.save(record);

        // Recalculate score if feature enabled
        try {
            scoreService.calculateScoresForSession(session.getId() != null ? session.getId().toString() : null);
        } catch (Exception e) {
            // Ignore if scoring not configured
        }

        String message = (verificationStatus == VerificationStatus.LATE)
                ? "Điểm danh thành công (Ghi nhận đi học muộn)"
                : "Điểm danh thành công";
        return toResponse(record, message);
    }

    public List<AttendanceResponse> getAttendanceForSession(String sessionId) {
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        var enrollments = enrollmentRepository.findByClassGroupId(session.getCourse().getId());
        List<AttendanceRecord> existingRecords = attendanceRecordRepository.findBySessionId(session.getId());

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
                resp.setStudentId(String.valueOf(student.getId()));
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
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        User student = resolveStudent(studentId);

        VerificationStatus status;
        try {
            status = VerificationStatus.valueOf(statusStr.toUpperCase());
        } catch (Exception e) {
            status = VerificationStatus.VERIFIED;
        }

        var recordOpt = attendanceRecordRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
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
            scoreService.calculateScoresForSession(session.getId() != null ? session.getId().toString() : sessionId);
        } catch (Exception e) {
            // Ignore if scoring not configured
        }

        return toResponse(record, "Attendance updated successfully");
    }

    public List<AttendanceResponse> getAttendanceForStudent(String studentId) {
        User student = resolveStudent(studentId);
        return attendanceRecordRepository.findByStudentIdOrderByScannedAtDesc(student.getId()).stream()
                .map(record -> toResponse(record, null))
                .collect(Collectors.toList());
    }

    private AttendanceResponse toResponse(AttendanceRecord record, String message) {
        AttendanceResponse response = new AttendanceResponse();
        response.setId(record.getId() != null ? record.getId().toString() : null);
        response.setSessionId(record.getSession() != null && record.getSession().getId() != null ? record.getSession().getId().toString() : null);
        response.setStudentId(record.getStudent() != null && record.getStudent().getId() != null ? record.getStudent().getId().toString() : null);
        response.setStudentName(record.getStudent() != null ? record.getStudent().getName() : "");
        response.setStudentEmail(record.getStudent() != null ? record.getStudent().getEmail() : "");
        response.setScannedAt(record.getScannedAt());
        response.setVerificationStatus(record.getVerificationStatus().name());
        response.setNote(record.getNote());
        response.setMessage(message);
        response.setLatitude(record.getLatitude());
        response.setLongitude(record.getLongitude());
        response.setDistanceMeters(record.getDistanceMeters());
        response.setDeviceId(record.getDeviceId());
        return response;
    }
}
