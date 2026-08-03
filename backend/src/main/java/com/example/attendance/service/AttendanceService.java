package com.example.attendance.service;

import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.DuplicateAttendanceException;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AttendanceService {

    private final AttendanceRecordRepository attendanceRecordRepository;
    private final UserRepository userRepository;
    private final SessionService sessionService;

    public AttendanceService(AttendanceRecordRepository attendanceRecordRepository,
                             UserRepository userRepository,
                             SessionService sessionService) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
        this.sessionService = sessionService;
    }

    /**
     * Records attendance for a student using a QR token.
     * Validates the session is active, the QR hasn't expired, and the student hasn't already submitted.
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId) {
        // Find session by QR token
        ClassSession session = sessionService.findByQrToken(qrToken);

        // Validate session is active and QR not expired
        sessionService.validateSessionForAttendance(session);

        // Check for duplicate
        if (attendanceRecordRepository.existsBySessionIdAndStudentId(session.getId(), studentId)) {
            throw new DuplicateAttendanceException("Attendance already recorded for this session");
        }

        // Fetch student
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));

        // Create attendance record
        AttendanceRecord record = new AttendanceRecord(session, student, VerificationStatus.VERIFIED);
        record = attendanceRecordRepository.save(record);

        return toResponse(record, "Attendance recorded successfully");
    }

    public List<AttendanceResponse> getAttendanceForSession(String sessionId) {
        return attendanceRecordRepository.findBySessionId(sessionId).stream()
                .map(record -> toResponse(record, null))
                .collect(Collectors.toList());
    }

    public List<AttendanceResponse> getAttendanceForStudent(String studentId) {
        return attendanceRecordRepository.findByStudentId(studentId).stream()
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
        response.setMessage(message);
        return response;
    }
}
