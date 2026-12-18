package com.example.attendance.service;

import com.example.attendance.exception.SessionExpiredException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Dịch vụ sinh và xác thực mã QR động theo khung thời gian (Dynamic Signed QR —
 * HMAC-SHA256).
 * Mỗi chu kỳ {@code app.qr.rotation-seconds} giây (mặc định 15 giây, cấu hình
 * qua biến môi trường QR_ROTATION_SECONDS),
 * mã QR sẽ mang khung thời gian
 * {@code slot = floor(epochSeconds / rotationSeconds)} và chữ ký HMAC-SHA256
 * tương ứng.
 * Khi xác thực, hệ thống chỉ chấp nhận độ trễ khung thời gian trong tập {0, 1}
 * (khung hiện tại hoặc 1 khung liền trước)
 * và từ chối mọi mã QR cũ hơn hoặc bị giả mạo chữ ký.
 */
@Service
public class DynamicQrTokenService {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final int SIGNATURE_HEX_LENGTH = 16; // 64-bit truncated HMAC-SHA256 (compact for QR)
    private static final String KEY_DOMAIN_PREFIX = "QR_DYNAMIC_SLOT:";

    private final byte[] hmacKeyBytes;
    private final int rotationSeconds;
    private final boolean requireDynamicSignature;

    public DynamicQrTokenService(
            @Value("${app.jwt.secret:default-qr-signing-secret-key-at-least-32-chars}") String jwtSecret,
            @Value("${app.qr.rotation-seconds:15}") int rotationSeconds,
            @Value("${app.qr.require-dynamic-signature:true}") boolean requireDynamicSignature) {
        String safeSecret = (jwtSecret == null || jwtSecret.isBlank())
                ? "default-qr-signing-secret-key-at-least-32-chars"
                : jwtSecret;
        this.hmacKeyBytes = (KEY_DOMAIN_PREFIX + safeSecret).getBytes(StandardCharsets.UTF_8);
        this.rotationSeconds = Math.max(1, rotationSeconds);
        this.requireDynamicSignature = requireDynamicSignature;
    }

    public int getRotationSeconds() {
        return rotationSeconds;
    }

    public boolean isRequireDynamicSignature() {
        return requireDynamicSignature;
    }

    /**
     * Tính chỉ số khung thời gian hiện tại: slot = floor(epochSecond /
     * rotationSeconds).
     */
    public long currentSlot(Instant now) {
        Instant ref = (now != null) ? now : Instant.now();
        return Math.floorDiv(ref.getEpochSecond(), rotationSeconds);
    }

    /**
     * Số giây còn lại trong khung thời gian hiện tại (1..rotationSeconds).
     */
    public int secondsRemainingInSlot(Instant now) {
        Instant ref = (now != null) ? now : Instant.now();
        long elapsed = Math.floorMod(ref.getEpochSecond(), rotationSeconds);
        int remaining = (int) (rotationSeconds - elapsed);
        return remaining <= 0 ? rotationSeconds : remaining;
    }

    /**
     * Sinh chữ ký HMAC-SHA256 rút gọn (16 ký tự hex) cho cặp (qrToken, slot).
     */
    public String signSlot(String qrToken, long slot) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(hmacKeyBytes, HMAC_ALGORITHM));
            byte[] raw = mac.doFinal((qrToken + ":" + slot).getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(SIGNATURE_HEX_LENGTH);
            for (int i = 0; i < SIGNATURE_HEX_LENGTH / 2 && i < raw.length; i++) {
                sb.append(String.format("%02x", raw[i]));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể ký chữ ký HMAC cho mã QR động", e);
        }
    }

    /**
     * Tạo chuỗi nội dung QR đầy đủ kèm slot và chữ ký HMAC cho thời điểm hiện tại.
     */
    public String buildSignedQrPayload(String qrToken, Instant now) {
        long slot = currentSlot(now);
        String sig = signSlot(qrToken, slot);
        return "token=" + qrToken + "&slot=" + slot + "&sig=" + sig;
    }

    /**
     * Xác thực khung thời gian (độ trễ cho phép {0, 1}) và chữ ký HMAC-SHA256 của
     * mã QR.
     *
     * @throws SessionExpiredException nếu mã QR đã quá khung thời gian cho phép {0,
     *                                 1} hoặc chữ ký không hợp lệ
     */
    public void verifySlotAndSignature(String qrToken, Long providedSlot, String providedSig, Instant now) {
        if (providedSlot == null || providedSig == null || providedSig.isBlank()) {
            throw new SessionExpiredException(
                    "Mã QR thiếu thông tin xác thực động (slot/chữ ký). Vui lòng quét trực tiếp mã QR trên màn hình giảng viên.");
        }

        long current = currentSlot(now);
        long diff = current - providedSlot;
        // Độ trễ khung thời gian cho phép đúng tập {0, 1}
        if (diff < 0 || diff > 1) {
            throw new SessionExpiredException(
                    "Mã QR đã hết hiệu lực (quá thời gian xoay vòng " + rotationSeconds
                            + " giây). Vui lòng quét mã QR mới trên màn hình!");
        }

        String expectedSig = signSlot(qrToken, providedSlot);
        byte[] expectedBytes = expectedSig.getBytes(StandardCharsets.UTF_8);
        byte[] providedBytes = providedSig.trim().toLowerCase().getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expectedBytes, providedBytes)) {
            throw new SessionExpiredException("Chữ ký mã QR không hợp lệ hoặc đã bị chỉnh sửa!");
        }
    }

    /**
     * Phân tích chuỗi đầu vào từ camera quét QR / URL / mã PIN dự phòng.
     * Hỗ trợ:
     * - "PIN_123456"
     * - URL đầy đủ: "https://.../scan?token=<uuid>&slot=<slot>&sig=<sig>#..."
     * - Query string: "token=<uuid>&slot=<slot>&sig=<sig>"
     * - Định dạng rút gọn: "<uuid>|<slot>|<sig>"
     * - Token gốc không kèm chữ ký: "<uuid>"
     */
    public ParsedQrInput parseInput(String rawInput) {
        String trimmed = rawInput == null ? "" : rawInput.trim();
        if (trimmed.isEmpty()) {
            return new ParsedQrInput("", null, null, false, false);
        }
        if (trimmed.startsWith("PIN_")) {
            return new ParsedQrInput(trimmed, null, null, true, false);
        }

        // Loại bỏ phần URL fragment (#t=...) nếu có
        int hashIdx = trimmed.indexOf('#');
        String withoutHash = (hashIdx >= 0) ? trimmed.substring(0, hashIdx) : trimmed;

        if (withoutHash.contains("token=")) {
            String query = withoutHash.contains("?")
                    ? withoutHash.substring(withoutHash.indexOf('?') + 1)
                    : withoutHash;
            Map<String, String> params = parseQueryParams(query);
            String token = params.getOrDefault("token", "").trim();
            Long slot = parseLongOrNull(params.get("slot"));
            String sig = params.get("sig");
            boolean hasDynamic = params.containsKey("slot") || params.containsKey("sig");
            return new ParsedQrInput(token, slot, sig != null ? sig.trim() : null, false, hasDynamic);
        }

        if (withoutHash.contains("|")) {
            String[] parts = withoutHash.split("\\|", -1);
            String token = parts.length > 0 ? parts[0].trim() : "";
            Long slot = parts.length > 1 ? parseLongOrNull(parts[1]) : null;
            String sig = parts.length > 2 ? parts[2].trim() : null;
            return new ParsedQrInput(token, slot, sig, false, true);
        }

        return new ParsedQrInput(withoutHash, null, null, false, false);
    }

    private Map<String, String> parseQueryParams(String query) {
        Map<String, String> map = new HashMap<>();
        for (String pair : query.split("&")) {
            if (pair.isEmpty())
                continue;
            int eq = pair.indexOf('=');
            if (eq > 0) {
                String k = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
                String v = URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private Long parseLongOrNull(String val) {
        if (val == null || val.isBlank())
            return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public record ParsedQrInput(
            String token,
            Long slot,
            String signature,
            boolean pin,
            boolean hasDynamicParams) {
    }
}
