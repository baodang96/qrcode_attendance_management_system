package com.example.attendance.notification.service;

import com.example.attendance.notification.dto.DeviceTokenRequest;
import com.example.attendance.notification.entity.DeviceToken;
import com.example.attendance.notification.repository.DeviceTokenRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;

@Service
public class DeviceTokenService {

    private final DeviceTokenRepository deviceTokenRepository;

    public DeviceTokenService(DeviceTokenRepository deviceTokenRepository) {
        this.deviceTokenRepository = deviceTokenRepository;
    }

    @Transactional
    public void registerToken(Long userId, DeviceTokenRequest request) {
        String token = request.getFcmToken().trim();
        DeviceToken existing = deviceTokenRepository.findByFcmToken(token).orElse(null);
        if (existing != null) {
            existing.setUserId(userId);
            existing.setDeviceInfo(request.getDeviceInfo());
            existing.setIsActive(true);
            deviceTokenRepository.save(existing);
        } else {
            deviceTokenRepository.save(new DeviceToken(userId, token, request.getDeviceInfo()));
        }
    }

    @Transactional
    public void unregisterToken(String fcmToken) {
        deviceTokenRepository.findByFcmToken(fcmToken.trim()).ifPresent(dt -> {
            dt.setIsActive(false);
            deviceTokenRepository.save(dt);
        });
    }

    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUser(Long userId) {
        return deviceTokenRepository.findByUserIdAndIsActiveTrue(userId).stream()
                .map(DeviceToken::getFcmToken)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUsers(Collection<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return List.of();
        return deviceTokenRepository.findByUserIdInAndIsActiveTrue(userIds).stream()
                .map(DeviceToken::getFcmToken)
                .distinct()
                .toList();
    }

    @Transactional
    public void deactivateTokens(Collection<String> fcmTokens) {
        if (fcmTokens == null || fcmTokens.isEmpty()) return;
        List<DeviceToken> tokens = deviceTokenRepository.findByFcmTokenIn(fcmTokens);
        tokens.forEach(t -> t.setIsActive(false));
        deviceTokenRepository.saveAll(tokens);
    }
}
