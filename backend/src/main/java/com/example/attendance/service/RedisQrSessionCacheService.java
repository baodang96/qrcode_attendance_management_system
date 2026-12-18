package com.example.attendance.service;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Dịch vụ lưu trữ trạng thái phiên QR đang mở và chống quét trùng / trùng Device ID trên Redis.
 *
 * Cấu trúc key trong Redis (cập nhật trực tiếp tại chỗ bằng lệnh atomic, không xóa dữ liệu đang có):
 * 1. Hash {@code qr:session:{qrToken}} (TTL theo qrExpiresAt): thông tin phiên đang mở (sessionId, courseId, status, ...)
 * 2. String {@code qr:pin:{pin}} (TTL theo qrExpiresAt): ánh xạ nhanh mã PIN 6 số -> qrToken
 * 3. Set {@code qr:session:{sessionId}:students} (TTL 2h): tập studentId đã điểm danh (SADD atomic chống quét trùng)
 * 4. Hash {@code qr:session:{sessionId}:devices} (TTL 2h): ánh xạ deviceId -> "studentId|studentName|studentCode" (HSETNX atomic chống điểm danh hộ)
 *
 * Nếu Redis tắt (app.redis.enabled=false) hoặc tạm thời không kết nối được, toàn bộ hàm đều degrade an toàn về DB.
 */
@Service
public class RedisQrSessionCacheService {

    private static final Logger log = LoggerFactory.getLogger(RedisQrSessionCacheService.class);

    private static final String SESSION_TOKEN_KEY_PREFIX = "qr:session:";
    private static final String PIN_KEY_PREFIX = "qr:pin:";
    private static final Duration GUARD_TTL = Duration.ofHours(2);

    private final StringRedisTemplate redisTemplate;
    private final boolean redisEnabled;

    public record DeviceLockResult(boolean acquired, Long ownerStudentId, String ownerName, String ownerStudentCode) {}

    public record CachedQrSession(
            Long sessionId,
            Long courseId,
            String qrToken,
            SessionStatus status,
            Instant qrExpiresAt
    ) {}

    @Autowired
    public RedisQrSessionCacheService(
            @Autowired(required = false) StringRedisTemplate redisTemplate,
            @Value("${app.redis.enabled:true}") boolean redisEnabled) {
        this.redisTemplate = redisTemplate;
        this.redisEnabled = redisEnabled;
    }

    public boolean isAvailable() {
        return redisEnabled && redisTemplate != null;
    }

    /**
     * Lưu hoặc cập nhật trực tiếp thông tin phiên QR đang mở vào Redis Hash kèm ánh xạ mã PIN 6 số.
     */
    public void cacheActiveSession(ClassSession session, Instant now) {
        if (!isAvailable() || session == null || session.getQrToken() == null || session.getId() == null) {
            return;
        }
        try {
            String tokenKey = SESSION_TOKEN_KEY_PREFIX + session.getQrToken();
            Map<String, String> fields = new HashMap<>();
            fields.put("sessionId", String.valueOf(session.getId()));
            fields.put("courseId", session.getCourse() != null && session.getCourse().getId() != null
                    ? String.valueOf(session.getCourse().getId()) : "");
            fields.put("status", session.getStatus() != null ? session.getStatus().name() : SessionStatus.ACTIVE.name());
            fields.put("qrExpiresAtEpochMs", session.getQrExpiresAt() != null
                    ? String.valueOf(session.getQrExpiresAt().toEpochMilli()) : "");
            fields.put("geofencingEnabled", String.valueOf(session.isGeofencingEnabled()));
            if (session.getLatitude() != null) fields.put("latitude", String.valueOf(session.getLatitude()));
            if (session.getLongitude() != null) fields.put("longitude", String.valueOf(session.getLongitude()));
            if (session.getMaxRadiusMeters() != null) fields.put("maxRadiusMeters", String.valueOf(session.getMaxRadiusMeters()));

            String pin = SessionService.generatePinFromToken(session.getQrToken());
            fields.put("pin", pin);

            Duration ttl = computeSessionTtl(session.getQrExpiresAt(), now);
            redisTemplate.opsForHash().putAll(tokenKey, fields);
            redisTemplate.expire(tokenKey, ttl);

            String pinKey = PIN_KEY_PREFIX + pin;
            redisTemplate.opsForValue().set(pinKey, session.getQrToken(), ttl);
        } catch (Exception ex) {
            log.warn("Redis cacheActiveSession failed for session {}: {}", session.getId(), ex.getMessage());
        }
    }

    /**
     * Cập nhật trực tiếp trạng thái phiên (ví dụ EXPIRED / CLOSED) và gỡ ánh xạ mã PIN khi phiên kết thúc.
     */
    public void evictActiveSession(ClassSession session) {
        if (!isAvailable() || session == null || session.getQrToken() == null) {
            return;
        }
        try {
            String tokenKey = SESSION_TOKEN_KEY_PREFIX + session.getQrToken();
            String pinKey = PIN_KEY_PREFIX + SessionService.generatePinFromToken(session.getQrToken());
            redisTemplate.delete(tokenKey);
            redisTemplate.delete(pinKey);
        } catch (Exception ex) {
            log.warn("Redis evictActiveSession failed for session {}: {}", session.getId(), ex.getMessage());
        }
    }

    /**
     * Tra cứu nhanh thông tin phiên đang mở theo qrToken từ Redis Hash.
     */
    public Optional<CachedQrSession> getCachedSessionByToken(String qrToken) {
        if (!isAvailable() || qrToken == null || qrToken.isBlank()) {
            return Optional.empty();
        }
        try {
            String tokenKey = SESSION_TOKEN_KEY_PREFIX + qrToken;
            Map<Object, Object> entries = redisTemplate.opsForHash().entries(tokenKey);
            if (entries == null || entries.isEmpty()) {
                return Optional.empty();
            }
            Long sessionId = parseLongObj(entries.get("sessionId"));
            Long courseId = parseLongObj(entries.get("courseId"));
            String statusStr = entries.get("status") != null ? entries.get("status").toString() : null;
            Long expMs = parseLongObj(entries.get("qrExpiresAtEpochMs"));
            if (sessionId == null || statusStr == null) {
                return Optional.empty();
            }
            SessionStatus status = SessionStatus.valueOf(statusStr);
            Instant expiresAt = expMs != null ? Instant.ofEpochMilli(expMs) : null;
            return Optional.of(new CachedQrSession(sessionId, courseId, qrToken, status, expiresAt));
        } catch (Exception ex) {
            log.warn("Redis getCachedSessionByToken failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Tra cứu nhanh qrToken tương ứng với mã PIN 6 số đang hoạt động trên Redis.
     */
    public Optional<String> resolveQrTokenByPin(String pin) {
        if (!isAvailable() || pin == null || pin.isBlank()) {
            return Optional.empty();
        }
        try {
            String token = redisTemplate.opsForValue().get(PIN_KEY_PREFIX + pin.trim());
            return (token != null && !token.isBlank()) ? Optional.of(token) : Optional.empty();
        } catch (Exception ex) {
            log.warn("Redis resolveQrTokenByPin failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Khóa atomic chống quét trùng theo (sessionId, studentId) bằng Redis Set (SADD).
     *
     * @return {@code Optional.of(true)} nếu sinh viên được phép ghi nhận lần đầu,
     *         {@code Optional.of(false)} nếu sinh viên đã điểm danh trong phiên này,
     *         {@code Optional.empty()} nếu Redis không khả dụng (fallback về DB).
     */
    public Optional<Boolean> tryAcquireStudentCheckIn(Long sessionId, Long studentId) {
        if (!isAvailable() || sessionId == null || studentId == null) {
            return Optional.empty();
        }
        try {
            String key = studentSetKey(sessionId);
            Long added = redisTemplate.opsForSet().add(key, String.valueOf(studentId));
            redisTemplate.expire(key, GUARD_TTL);
            return Optional.of(added != null && added > 0);
        } catch (Exception ex) {
            log.warn("Redis tryAcquireStudentCheckIn failed for session={}, student={}: {}", sessionId, studentId, ex.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Hoàn tác khóa sinh viên trên Redis Set nếu giao dịch lưu DB thất bại/rollback.
     */
    public void releaseStudentCheckIn(Long sessionId, Long studentId) {
        if (!isAvailable() || sessionId == null || studentId == null) {
            return;
        }
        try {
            redisTemplate.opsForSet().remove(studentSetKey(sessionId), String.valueOf(studentId));
        } catch (Exception ex) {
            log.warn("Redis releaseStudentCheckIn failed: {}", ex.getMessage());
        }
    }

    /**
     * Khóa atomic chống điểm danh hộ trên cùng thiết bị (sessionId, deviceId) bằng Redis Hash HSETNX.
     *
     * @return {@code Optional.empty()} nếu Redis không khả dụng (fallback về DB),
     *         ngược lại trả về {@link DeviceLockResult} cho biết đã khóa thành công hay đã bị sinh viên khác dùng.
     */
    public Optional<DeviceLockResult> tryAcquireDeviceForSession(
            Long sessionId, String deviceId, Long studentId, String studentName, String studentCode) {
        if (!isAvailable() || sessionId == null || deviceId == null || deviceId.isBlank() || studentId == null) {
            return Optional.empty();
        }
        try {
            String key = deviceHashKey(sessionId);
            String cleanDevice = deviceId.trim();
            String safeName = studentName != null ? studentName.replace("|", " ") : "";
            String safeCode = studentCode != null ? studentCode.replace("|", " ") : "";
            String payload = studentId + "|" + safeName + "|" + safeCode;

            Boolean put = redisTemplate.opsForHash().putIfAbsent(key, cleanDevice, payload);
            redisTemplate.expire(key, GUARD_TTL);
            if (Boolean.TRUE.equals(put)) {
                return Optional.of(new DeviceLockResult(true, studentId, safeName, safeCode));
            }

            Object existingObj = redisTemplate.opsForHash().get(key, cleanDevice);
            if (existingObj == null) {
                return Optional.of(new DeviceLockResult(true, studentId, safeName, safeCode));
            }
            String[] parts = existingObj.toString().split("\\|", -1);
            Long ownerId = parts.length > 0 ? parseLongObj(parts[0]) : null;
            String ownerName = parts.length > 1 ? parts[1] : "";
            String ownerCode = parts.length > 2 ? parts[2] : "";
            boolean sameStudent = ownerId != null && ownerId.equals(studentId);
            return Optional.of(new DeviceLockResult(sameStudent, ownerId, ownerName, ownerCode));
        } catch (Exception ex) {
            log.warn("Redis tryAcquireDeviceForSession failed for session={}: {}", sessionId, ex.getMessage());
            return Optional.empty();
        }
    }

    /**
     * Hoàn tác khóa Device ID trên Redis Hash nếu giao dịch lưu DB thất bại/rollback.
     */
    public void releaseDeviceForSession(Long sessionId, String deviceId) {
        if (!isAvailable() || sessionId == null || deviceId == null || deviceId.isBlank()) {
            return;
        }
        try {
            redisTemplate.opsForHash().delete(deviceHashKey(sessionId), deviceId.trim());
        } catch (Exception ex) {
            log.warn("Redis releaseDeviceForSession failed: {}", ex.getMessage());
        }
    }

    private String studentSetKey(Long sessionId) {
        return SESSION_TOKEN_KEY_PREFIX + sessionId + ":students";
    }

    private String deviceHashKey(Long sessionId) {
        return SESSION_TOKEN_KEY_PREFIX + sessionId + ":devices";
    }

    private Duration computeSessionTtl(Instant expiresAt, Instant now) {
        Instant ref = now != null ? now : Instant.now();
        if (expiresAt == null || !expiresAt.isAfter(ref)) {
            return Duration.ofMinutes(5);
        }
        long seconds = Duration.between(ref, expiresAt).getSeconds() + 30;
        return Duration.ofSeconds(Math.max(60, seconds));
    }

    private Long parseLongObj(Object value) {
        if (value == null) return null;
        try {
            String s = value.toString().trim();
            return s.isEmpty() ? null : Long.parseLong(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
