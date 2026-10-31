package com.example.attendance.service;

import com.example.attendance.dto.DeviceTokenRequest;
import com.example.attendance.entity.DeviceToken;
import com.example.attendance.entity.User;
import com.example.attendance.repository.DeviceTokenRepository;
import com.example.attendance.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class DeviceTokenService {

    private static final Logger log = LoggerFactory.getLogger(DeviceTokenService.class);

    private final DeviceTokenRepository deviceTokenRepository;
    private final UserRepository userRepository;

    public DeviceTokenService(DeviceTokenRepository deviceTokenRepository, UserRepository userRepository) {
        this.deviceTokenRepository = deviceTokenRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void registerToken(Long userId, DeviceTokenRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));

        DeviceToken token = deviceTokenRepository.findByFcmToken(request.getFcmToken())
                .orElse(new DeviceToken());

        token.setUser(user);
        token.setFcmToken(request.getFcmToken());
        if (request.getDeviceInfo() != null) {
            token.setDeviceInfo(request.getDeviceInfo());
        }
        token.setIsActive(true);
        token.setUpdatedAt(Instant.now());

        deviceTokenRepository.save(token);
        log.info("Registered FCM token for user {}: {}", userId, request.getFcmToken().substring(0, Math.min(15, request.getFcmToken().length())) + "...");
    }

    @Transactional
    public void unregisterToken(String fcmToken) {
        deviceTokenRepository.findByFcmToken(fcmToken).ifPresent(token -> {
            token.setIsActive(false);
            token.setUpdatedAt(Instant.now());
            deviceTokenRepository.save(token);
            log.info("Deactivated FCM token: {}", fcmToken.substring(0, Math.min(15, fcmToken.length())) + "...");
        });
    }

    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUser(Long userId) {
        return deviceTokenRepository.findByUserIdAndIsActiveTrue(userId)
                .stream()
                .map(DeviceToken::getFcmToken)
                .distinct()
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUsers(List<Long> userIds) {
        return deviceTokenRepository.findByUserIdInAndIsActiveTrue(userIds)
                .stream()
                .map(DeviceToken::getFcmToken)
                .distinct()
                .collect(Collectors.toList());
    }
}
