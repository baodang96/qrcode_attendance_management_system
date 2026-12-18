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

/**
 * Controller quản lý vòng đời các phiên điểm danh (tạo phiên, xem danh sách, sinh ảnh QR, đóng và mở lại phiên điểm danh).
 * Tác giả: baodang96
 * @author baodang96
 */
@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    // Dịch vụ xử lý nghiệp vụ tạo, đóng, mở lại và truy vấn thông tin phiên điểm danh
    private final SessionService sessionService;
    // Dịch vụ tạo hình ảnh mã QR dạng PNG từ chuỗi token bảo mật của phiên điểm danh
    private final QrCodeService qrCodeService;

    /**
     * Khởi tạo SessionController với các dịch vụ SessionService và QrCodeService qua constructor.
     * Nhận hai service phụ thuộc để xử lý các yêu cầu quản lý phiên điểm danh và kết xuất mã QR.
     * Tác giả: baodang96
     * @author baodang96
     */
    public SessionController(SessionService sessionService, QrCodeService qrCodeService) {
        this.sessionService = sessionService;
        this.qrCodeService = qrCodeService;
    }

    /**
     * API dành cho Giảng viên khởi tạo một phiên điểm danh mới cho lớp học phần.
     * Nhận thông tin cấu hình phiên từ CreateSessionRequest và mã định danh giảng viên từ Authentication,
     * gọi SessionService tạo phiên mới kèm mã QR token rồi trả về SessionResponse.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PostMapping
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> createSession(
            @Valid @RequestBody CreateSessionRequest request,
            Authentication authentication) {
        // Mã định danh của giảng viên đang đăng nhập thực hiện mở phiên điểm danh mới
        String lecturerId = authentication.getName();
        // Thông tin chi tiết của phiên điểm danh vừa được khởi tạo thành công
        SessionResponse response = sessionService.createSession(request, lecturerId);
        return ResponseEntity.ok(response);
    }

    /**
     * API lấy danh sách các phiên điểm danh dựa theo quyền của người dùng đang đăng nhập.
     * Nếu người dùng có quyền ROLE_ADMIN thì trả về tất cả các phiên điểm danh trong hệ thống;
     * ngược lại trả về danh sách các phiên điểm danh do giảng viên hiện tại tạo ra.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping
    public ResponseEntity<List<SessionResponse>> listSessions(Authentication authentication) {
        // Mã định danh tài khoản người dùng đang truy vấn danh sách phiên điểm danh
        String userId = authentication.getName();
        // Check if user has ROLE_ADMIN authority
        // Cờ xác định người dùng hiện tại có mang quyền Quản trị viên (ROLE_ADMIN) hay không
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) {
            return ResponseEntity.ok(sessionService.getAllSessions());
        }
        return ResponseEntity.ok(sessionService.getSessionsForLecturer(userId));
    }

    /**
     * API lấy thông tin chi tiết của một phiên điểm danh theo ID.
     * Truy xuất SessionResponse từ SessionService; nếu người gọi là sinh viên (ROLE_STUDENT) thì xóa ẩn trường qrToken
     * để tránh việc sinh viên lấy mã token điểm danh trực tiếp từ API mà không quét mã QR trên màn hình giảng viên.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/{id}")
    public ResponseEntity<SessionResponse> getSession(@PathVariable String id, Authentication authentication) {
        // Đối tượng dữ liệu phản hồi chứa thông tin chi tiết của phiên điểm danh theo mã id
        SessionResponse resp = sessionService.getSession(id);
        if (isStudent(authentication)) {
            resp.setQrToken(null);
            resp.setQrSlot(null);
            resp.setQrSignature(null);
        }
        return ResponseEntity.ok(resp);
    }

    /**
     * API lấy mã QR động hiện hành (kèm qrSlot, qrSignature, qrRotationSeconds, qrSlotExpiresInSeconds)
     * dành riêng cho Giảng viên / Admin khi trình chiếu mã QR xoay vòng theo chu kỳ cấu hình.
     */
    @GetMapping("/{id}/qr-token")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<SessionResponse> getDynamicQrToken(@PathVariable String id) {
        return ResponseEntity.ok(sessionService.getSession(id));
    }

    /**
     * API sinh và trả về hình ảnh mã QR (định dạng PNG) cho một phiên điểm danh cụ thể.
     * Chỉ cho phép Quản trị viên và Giảng viên truy cập: lấy thông tin phiên điểm danh theo id,
     * dùng QrCodeService tạo mảng byte ảnh PNG từ qrToken của phiên và trả về với Content-Type image/png.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/{id}/qrcode")
    @PreAuthorize("hasAnyRole('ADMIN', 'LECTURER')")
    public ResponseEntity<byte[]> getQrCodeImage(@PathVariable String id) {
        // Chuỗi nội dung mã QR động (token=...&slot=...&sig=...) của khung thời gian hiện tại
        String signedPayload = sessionService.getSignedQrPayload(id);
        // Dữ liệu nhị phân của bức ảnh mã QR định dạng PNG được sinh ra từ mã QR động
        byte[] image = qrCodeService.generateQrCodeImage(signedPayload);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .body(image);
    }

    /**
     * API dành cho Giảng viên đóng kết thúc sớm một phiên điểm danh đang mở.
     * Nhận ID phiên điểm danh trên đường dẫn và định danh giảng viên từ Authentication,
     * gọi SessionService chuyển trạng thái phiên sang đóng và trả về SessionResponse sau khi cập nhật.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/{id}/close")
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> closeSession(
            @PathVariable String id,
            Authentication authentication) {
        // Mã định danh của giảng viên thực hiện yêu cầu đóng phiên điểm danh
        String lecturerId = authentication.getName();
        return ResponseEntity.ok(sessionService.closeSession(id, lecturerId));
    }

    /**
     * API dành cho Giảng viên mở lại một phiên điểm danh đã đóng với thời lượng gia hạn mới.
     * Cho phép truyền thời gian mở lại (durationMinutes) qua request body ReopenSessionRequest hoặc qua query parameter,
     * tự động đồng bộ giá trị vào đối tượng request nếu bị khuyết rồi gọi SessionService mở lại phiên điểm danh.
     * Tác giả: baodang96
     * @author baodang96
     */
    @PutMapping("/{id}/reopen")
    @PreAuthorize("hasRole('LECTURER')")
    public ResponseEntity<SessionResponse> reopenSession(
            @PathVariable String id,
            @RequestBody(required = false) ReopenSessionRequest request,
            @RequestParam(required = false) Integer durationMinutes,
            Authentication authentication) {
        // Mã định danh của giảng viên thực hiện thao tác mở lại phiên điểm danh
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

    /**
     * API lấy danh sách toàn bộ các phiên điểm danh thuộc về một nhóm lớp học phần cụ thể.
     * Truy vấn danh sách SessionResponse theo classGroupId; nếu người yêu cầu là sinh viên thì ẩn toàn bộ qrToken
     * của từng phiên trước khi trả kết quả về để đảm bảo an toàn chống gian lận điểm danh.
     * Tác giả: baodang96
     * @author baodang96
     */
    @GetMapping("/class-group/{classGroupId}")
    public ResponseEntity<List<SessionResponse>> getSessionsByClassGroup(
            @PathVariable String classGroupId,
            Authentication authentication) {
        // Danh sách các phiên điểm danh của nhóm lớp học phần được lấy từ tầng dịch vụ
        List<SessionResponse> sessions = sessionService.getSessionsByClassGroup(classGroupId);
        if (isStudent(authentication)) {
            sessions.forEach(s -> s.setQrToken(null));
        }
        return ResponseEntity.ok(sessions);
    }

    /**
     * Phương thức nội bộ kiểm tra xem người dùng hiện tại có mang vai trò Sinh viên (ROLE_STUDENT) hay không.
     * Nhận đối tượng Authentication, kiểm tra khác null và đối chiếu danh sách quyền (authorities); trả về true nếu là sinh viên.
     * Tác giả: baodang96
     * @author baodang96
     */
    private boolean isStudent(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_STUDENT"));
    }
}
