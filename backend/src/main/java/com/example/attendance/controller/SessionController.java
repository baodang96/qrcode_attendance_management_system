package com.example.attendance.controller;

import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.ReopenSessionRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.service.QrCodeService;
import com.example.attendance.service.SessionService;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;
    private final QrCodeService qrCodeService;

    public SessionController(SessionService sessionService, QrCodeService qrCodeService) {
        this.sessionService = sessionService;
        this.qrCodeService = qrCodeService;
    }

    @PostMapping
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> createSession(
            @Valid @RequestBody CreateSessionRequest request,
            Authentication authentication) {
        String lecturerId = authentication.getName();
        SessionResponse response = sessionService.createSession(request, lecturerId);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<SessionResponse>> listSessions(Authentication authentication) {
        String userId = authentication.getName();
        // Check if user has ROLE_ADMIN authority
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) {
            return ResponseEntity.ok(sessionService.getAllSessions());
        }
        return ResponseEntity.ok(sessionService.getSessionsForLecturer(userId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SessionResponse> getSession(@PathVariable String id, Authentication authentication) {
        SessionResponse resp = sessionService.getSession(id);
        if (isStudent(authentication)) {
            resp.setQrToken(null);
        }
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/{id}/qrcode")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> getQrCodeImage(@PathVariable String id) {
        SessionResponse session = sessionService.getSession(id);
        byte[] image = qrCodeService.generateQrCodeImage(session.getQrToken());
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .body(image);
    }

    @PutMapping("/{id}/close")
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> closeSession(
            @PathVariable String id,
            Authentication authentication) {
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(sessionService.closeSession(id, lecturerId));
    }

    @PutMapping("/{id}/reopen")
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> reopenSession(
            @PathVariable String id,
            @RequestBody(required = false) ReopenSessionRequest request,
            @RequestParam(required = false) Integer durationMinutes,
            Authentication authentication) {
        String lecturerId = authentication.getName();
        if (request == null) {
            request = new ReopenSessionRequest();
            if (durationMinutes != null) {
                request.setDurationMinutes(durationMinutes);
            }
        } else if (request.getDurationMinutes() == null && durationMinutes != null) {
            request.setDurationMinutes(durationMinutes);
        }
        return ResponseEntity.ok(sessionService.reopenSession(id, request, lecturerId));
    }

    @GetMapping("/class-group/{classGroupId}")
    public ResponseEntity<List<SessionResponse>> getSessionsByClassGroup(
            @PathVariable String classGroupId,
            Authentication authentication) {
        List<SessionResponse> sessions = sessionService.getSessionsByClassGroup(classGroupId);
        if (isStudent(authentication)) {
            sessions.forEach(s -> s.setQrToken(null));
        }
        return ResponseEntity.ok(sessions);
    }

    private boolean isStudent(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_STUDENT"));
    }
}
