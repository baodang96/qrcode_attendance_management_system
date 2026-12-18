package com.example.attendance.service;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.exception.SessionExpiredException;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DynamicQrTokenServiceTest {

    private static final String TEST_SECRET = "TestSecretKeyForDynamicQrSigningAtLeast32Chars!!";
    private static final String QR_TOKEN = "550e8400-e29b-41d4-a716-446655440000";

    @Mock private ClassSessionRepository sessionRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private UserRepository userRepository;
    @Mock private AttendanceRecordRepository attendanceRecordRepository;
    @Mock private StudentEnrollmentRepository enrollmentRepository;

    @Test
    @DisplayName("Chấp nhận mã QR thuộc khung thời gian hiện tại (diff = 0) và khung liền trước (diff = 1)")
    void acceptCurrentAndPreviousSlotWithinGraceWindow() {
        DynamicQrTokenService service = new DynamicQrTokenService(TEST_SECRET, 15, true);
        Instant now = Instant.ofEpochSecond(1_700_000_010L); // slot = 113333334
        long currentSlot = service.currentSlot(now);

        // diff = 0 (khung hiện tại)
        String sig0 = service.signSlot(QR_TOKEN, currentSlot);
        assertDoesNotThrow(() -> service.verifySlotAndSignature(QR_TOKEN, currentSlot, sig0, now));

        // diff = 1 (khung liền trước — 15s trước)
        String sig1 = service.signSlot(QR_TOKEN, currentSlot - 1);
        assertDoesNotThrow(() -> service.verifySlotAndSignature(QR_TOKEN, currentSlot - 1, sig1, now));
    }

    @Test
    @DisplayName("Từ chối mã QR cũ hơn 1 khung thời gian (diff >= 2) và khung tương lai (diff < 0)")
    void rejectExpiredOldSlotsAndFutureSlots() {
        DynamicQrTokenService service = new DynamicQrTokenService(TEST_SECRET, 15, true);
        Instant now = Instant.ofEpochSecond(1_700_000_010L);
        long currentSlot = service.currentSlot(now);

        // diff = 2 (quá độ trễ {0, 1})
        String sigOld = service.signSlot(QR_TOKEN, currentSlot - 2);
        assertThrows(SessionExpiredException.class,
                () -> service.verifySlotAndSignature(QR_TOKEN, currentSlot - 2, sigOld, now));

        // diff = -1 (khung tương lai)
        String sigFuture = service.signSlot(QR_TOKEN, currentSlot + 1);
        assertThrows(SessionExpiredException.class,
                () -> service.verifySlotAndSignature(QR_TOKEN, currentSlot + 1, sigFuture, now));
    }

    @Test
    @DisplayName("Từ chối khi sinh viên tự sửa slot hoặc giả mạo chữ ký HMAC")
    void rejectTamperedSlotOrSignature() {
        DynamicQrTokenService service = new DynamicQrTokenService(TEST_SECRET, 15, true);
        Instant now = Instant.ofEpochSecond(1_700_000_010L);
        long currentSlot = service.currentSlot(now);

        // Lấy chữ ký của slot cũ (currentSlot - 2) nhưng giả mạo tham số slot thành currentSlot
        String oldSig = service.signSlot(QR_TOKEN, currentSlot - 2);
        assertThrows(SessionExpiredException.class,
                () -> service.verifySlotAndSignature(QR_TOKEN, currentSlot, oldSig, now));

        // Chữ ký ngẫu nhiên sai
        assertThrows(SessionExpiredException.class,
                () -> service.verifySlotAndSignature(QR_TOKEN, currentSlot, "deadbeef00112233", now));
    }

    @Test
    @DisplayName("Hỗ trợ cấu hình chu kỳ xoay vòng tùy chỉnh từ biến môi trường (ví dụ 30 giây)")
    void respectsCustomRotationSeconds() {
        DynamicQrTokenService service30 = new DynamicQrTokenService(TEST_SECRET, 30, true);
        assertEquals(30, service30.getRotationSeconds());

        Instant t0 = Instant.ofEpochSecond(3000L); // slot = 100
        long slot100 = service30.currentSlot(t0);
        assertEquals(100L, slot100);
        String sig100 = service30.signSlot(QR_TOKEN, slot100);

        // Sau 45 giây (t = 3045 -> slot 101, diff = 1): vẫn hợp lệ
        assertDoesNotThrow(() -> service30.verifySlotAndSignature(QR_TOKEN, slot100, sig100, Instant.ofEpochSecond(3045L)));

        // Sau 60 giây (t = 3060 -> slot 102, diff = 2): bị từ chối
        assertThrows(SessionExpiredException.class,
                () -> service30.verifySlotAndSignature(QR_TOKEN, slot100, sig100, Instant.ofEpochSecond(3060L)));
    }

    @Test
    @DisplayName("Phân tích đúng URL đầy đủ, query string, định dạng pipe và mã PIN dự phòng")
    void parsesAllInputFormats() {
        DynamicQrTokenService service = new DynamicQrTokenService(TEST_SECRET, 15, true);

        var urlParsed = service.parseInput("https://iuh.edu.vn/scan?token=" + QR_TOKEN + "&slot=12345&sig=abcdef0123456789#t=9");
        assertEquals(QR_TOKEN, urlParsed.token());
        assertEquals(12345L, urlParsed.slot());
        assertEquals("abcdef0123456789", urlParsed.signature());
        assertTrue(urlParsed.hasDynamicParams());
        assertFalse(urlParsed.pin());

        var pipeParsed = service.parseInput(QR_TOKEN + "|12345|abcdef0123456789");
        assertEquals(QR_TOKEN, pipeParsed.token());
        assertEquals(12345L, pipeParsed.slot());
        assertEquals("abcdef0123456789", pipeParsed.signature());
        assertTrue(pipeParsed.hasDynamicParams());

        var pinParsed = service.parseInput("PIN_123456");
        assertTrue(pinParsed.pin());
    }

    @Test
    @DisplayName("SessionService.findByQrToken từ chối QR cũ (diff=2) và QR thiếu chữ ký khi bật requireDynamicSignature, vẫn cho phép PIN")
    void sessionServiceEnforcesDynamicQrAndAllowsPin() {
        Instant now = Instant.ofEpochSecond(1_700_000_015L);
        CourseLessonService stubLessonService = new CourseLessonService(null, null, null, null, null, null) {
            @Override
            public Instant nowInstant() {
                return now;
            }
        };
        DynamicQrTokenService dynamicService = new DynamicQrTokenService(TEST_SECRET, 15, true);
        SessionService sessionService = new SessionService(
                sessionRepository, courseRepository, userRepository,
                attendanceRecordRepository, enrollmentRepository,
                null, stubLessonService
        );
        sessionService.setDynamicQrTokenService(dynamicService);

        ClassSession session = new ClassSession();
        session.setId(1L);
        session.setQrToken(QR_TOKEN);
        session.setStatus(SessionStatus.ACTIVE);
        session.setQrExpiresAt(now.plusSeconds(600));

        when(sessionRepository.findByStatus(any())).thenReturn(Collections.emptyList());
        when(sessionRepository.findByQrToken(QR_TOKEN)).thenReturn(Optional.of(session));

        // 1. Mã QR hợp lệ khung hiện tại (diff=0) -> thành công
        String validPayload = dynamicService.buildSignedQrPayload(QR_TOKEN, now);
        assertSame(session, sessionService.findByQrToken("https://app.test/scan?" + validPayload));

        // 2. Mã QR cũ hơn 1 khung (diff=2) -> bị từ chối
        long oldSlot = dynamicService.currentSlot(now) - 2;
        String oldSig = dynamicService.signSlot(QR_TOKEN, oldSlot);
        assertThrows(SessionExpiredException.class,
                () -> sessionService.findByQrToken("token=" + QR_TOKEN + "&slot=" + oldSlot + "&sig=" + oldSig));

        // 3. Mã QR trần (bị cắt bỏ &slot=...&sig=...) -> bị từ chối khi requireDynamicSignature=true
        assertThrows(SessionExpiredException.class,
                () -> sessionService.findByQrToken(QR_TOKEN));

        // 4. Mã PIN dự phòng vẫn hoạt động bình thường
        String pin = sessionService.generatePinFromToken(QR_TOKEN);
        when(sessionRepository.findAll()).thenReturn(List.of(session));
        assertSame(session, sessionService.findByQrToken("PIN_" + pin));
    }
}
