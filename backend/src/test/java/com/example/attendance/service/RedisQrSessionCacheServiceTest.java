package com.example.attendance.service;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.SessionStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.SetOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RedisQrSessionCacheServiceTest {

    @Mock private HashOperations<String, Object, Object> hashOperations;
    @Mock private SetOperations<String, String> setOperations;
    @Mock private ValueOperations<String, String> valueOperations;

    private FakeStringRedisTemplate redisTemplate;
    private RedisQrSessionCacheService service;

    static class FakeStringRedisTemplate extends StringRedisTemplate {
        private final HashOperations<String, Object, Object> hashOps;
        private final SetOperations<String, String> setOps;
        private final ValueOperations<String, String> valueOps;
        final List<String> expiredKeys = new ArrayList<>();
        final List<String> deletedKeys = new ArrayList<>();

        FakeStringRedisTemplate(
                HashOperations<String, Object, Object> hashOps,
                SetOperations<String, String> setOps,
                ValueOperations<String, String> valueOps) {
            this.hashOps = hashOps;
            this.setOps = setOps;
            this.valueOps = valueOps;
        }

        @Override
        @SuppressWarnings("unchecked")
        public <HK, HV> HashOperations<String, HK, HV> opsForHash() {
            return (HashOperations<String, HK, HV>) hashOps;
        }

        @Override
        public SetOperations<String, String> opsForSet() {
            return setOps;
        }

        @Override
        public ValueOperations<String, String> opsForValue() {
            return valueOps;
        }

        @Override
        public Boolean expire(String key, Duration timeout) {
            expiredKeys.add(key);
            return true;
        }

        @Override
        public Boolean delete(String key) {
            deletedKeys.add(key);
            return true;
        }
    }

    @BeforeEach
    void setUp() {
        redisTemplate = new FakeStringRedisTemplate(hashOperations, setOperations, valueOperations);
        service = new RedisQrSessionCacheService(redisTemplate, true);
    }

    @Test
    void cacheActiveSession_storesHashAndPinMappingWithTtl() {
        Course course = new Course();
        course.setId(55L);
        ClassSession session = new ClassSession();
        session.setId(10L);
        session.setCourse(course);
        session.setQrToken("token-abc-123");
        session.setStatus(SessionStatus.ACTIVE);
        Instant now = Instant.parse("2026-12-18T03:00:00Z");
        session.setQrExpiresAt(now.plus(10, ChronoUnit.MINUTES));

        service.cacheActiveSession(session, now);

        verify(hashOperations).putAll(eq("qr:session:token-abc-123"), anyMap());
        assertThat(redisTemplate.expiredKeys).contains("qr:session:token-abc-123");
        String expectedPin = SessionService.generatePinFromToken("token-abc-123");
        verify(valueOperations).set(eq("qr:pin:" + expectedPin), eq("token-abc-123"), any());
    }

    @Test
    void getCachedSessionByToken_parsesHashCorrectly() {
        Instant exp = Instant.parse("2026-12-18T03:15:00Z");
        when(hashOperations.entries("qr:session:tok-1")).thenReturn(Map.of(
                "sessionId", "10",
                "courseId", "55",
                "status", "ACTIVE",
                "qrExpiresAtEpochMs", String.valueOf(exp.toEpochMilli())
        ));

        Optional<RedisQrSessionCacheService.CachedQrSession> result = service.getCachedSessionByToken("tok-1");

        assertThat(result).isPresent();
        assertThat(result.get().sessionId()).isEqualTo(10L);
        assertThat(result.get().courseId()).isEqualTo(55L);
        assertThat(result.get().status()).isEqualTo(SessionStatus.ACTIVE);
        assertThat(result.get().qrExpiresAt()).isEqualTo(exp);
    }

    @Test
    void tryAcquireStudentCheckIn_blocksDuplicateScanAtomically() {
        when(setOperations.add("qr:session:10:students", "101")).thenReturn(1L, 0L);

        assertThat(service.tryAcquireStudentCheckIn(10L, 101L)).contains(true);
        assertThat(service.tryAcquireStudentCheckIn(10L, 101L)).contains(false);
    }

    @Test
    void tryAcquireDeviceForSession_blocksDifferentStudentAndReturnsOwnerInfo() {
        when(hashOperations.putIfAbsent("qr:session:10:devices", "dev-xyz", "101|Nguyen Van A|20012345"))
                .thenReturn(true);
        when(hashOperations.putIfAbsent("qr:session:10:devices", "dev-xyz", "102|Tran Thi B|20067890"))
                .thenReturn(false);
        when(hashOperations.get("qr:session:10:devices", "dev-xyz"))
                .thenReturn("101|Nguyen Van A|20012345");

        var first = service.tryAcquireDeviceForSession(10L, "dev-xyz", 101L, "Nguyen Van A", "20012345");
        assertThat(first).isPresent();
        assertThat(first.get().acquired()).isTrue();

        var second = service.tryAcquireDeviceForSession(10L, "dev-xyz", 102L, "Tran Thi B", "20067890");
        assertThat(second).isPresent();
        assertThat(second.get().acquired()).isFalse();
        assertThat(second.get().ownerStudentId()).isEqualTo(101L);
        assertThat(second.get().ownerName()).isEqualTo("Nguyen Van A");
        assertThat(second.get().ownerStudentCode()).isEqualTo("20012345");
    }

    @Test
    void disabledRedis_returnsEmptySafely() {
        RedisQrSessionCacheService disabled = new RedisQrSessionCacheService(redisTemplate, false);
        assertThat(disabled.isAvailable()).isFalse();
        assertThat(disabled.tryAcquireStudentCheckIn(10L, 101L)).isEmpty();
        assertThat(disabled.tryAcquireDeviceForSession(10L, "dev", 101L, "A", "1")).isEmpty();
        assertThat(disabled.getCachedSessionByToken("tok")).isEmpty();
    }
}
