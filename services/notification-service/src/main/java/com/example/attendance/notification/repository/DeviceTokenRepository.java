package com.example.attendance.notification.repository;

import com.example.attendance.notification.entity.DeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DeviceTokenRepository extends JpaRepository<DeviceToken, Long> {
    Optional<DeviceToken> findByFcmToken(String fcmToken);
    List<DeviceToken> findByUserIdAndIsActiveTrue(Long userId);
    List<DeviceToken> findByUserIdInAndIsActiveTrue(Collection<Long> userIds);
    List<DeviceToken> findByFcmTokenIn(Collection<String> fcmTokens);
}
