package com.example.attendance.controller;

import com.example.attendance.dto.AttendanceRequest;
import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.service.AttendanceService;
import com.example.attendance.dto.UpdateAttendanceRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class AttendanceController {

    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    /**
     * Submit attendance by scanning a QR code.
     * The QR token is validated, and the authenticated student's attendance is recorded.
     */
    @PostMapping("/attendance")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<AttendanceResponse> submitAttendance(
            @Valid @RequestBody AttendanceRequest request,
            Authentication authentication) {
        String studentId = authentication.getName();
        AttendanceResponse response = attendanceService.recordAttendance(
                request.getQrToken(), studentId, request.getLatitude(), request.getLongitude(), request.getDeviceId()
        );
        return ResponseEntity.ok(response);
    }

    /**
     * Get attendance records for a specific session.
     * Available to lecturers and admins.
     */
    @GetMapping("/sessions/{sessionId}/attendance")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<List<AttendanceResponse>> getSessionAttendance(
            @PathVariable String sessionId) {
        return ResponseEntity.ok(attendanceService.getAttendanceForSession(sessionId));
    }

    /**
     * Update attendance record for a student in a session.
     * Available to lecturers and admins.
     */
    @PutMapping("/sessions/{sessionId}/attendance/{studentId}")
    @PreAuthorize("hasAnyRole('LECTURER', 'ADMIN')")
    public ResponseEntity<AttendanceResponse> updateAttendance(
            @PathVariable String sessionId,
            @PathVariable String studentId,
            @RequestBody UpdateAttendanceRequest request) {
        return ResponseEntity.ok(attendanceService.updateAttendanceRecord(
                sessionId, studentId, request.getVerificationStatus(), request.getNote()));
    }

    /**
     * Get attendance history for the currently authenticated student.
     */
    @GetMapping("/attendance/my")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<AttendanceResponse>> getMyAttendance(Authentication authentication) {
        String studentId = authentication.getName();
        return ResponseEntity.ok(attendanceService.getAttendanceForStudent(studentId));
    }
}
