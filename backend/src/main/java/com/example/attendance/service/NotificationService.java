package com.example.attendance.service;

import com.example.attendance.dto.NotificationResponse;
import com.example.attendance.entity.NotificationLog;
import com.example.attendance.entity.User;
import com.example.attendance.repository.NotificationLogRepository;
import com.example.attendance.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationLogRepository notificationLogRepository;
    private final DeviceTokenService deviceTokenService;
    private final FCMService fcmService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public NotificationService(NotificationLogRepository notificationLogRepository,
                               DeviceTokenService deviceTokenService,
                               FCMService fcmService,
                               UserRepository userRepository,
                               ObjectMapper objectMapper) {
        this.notificationLogRepository = notificationLogRepository;
        this.deviceTokenService = deviceTokenService;
        this.fcmService = fcmService;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    @Transactional
    public void cleanupLegacyMessageNotifications() {
        try {
            int deleted = notificationLogRepository.deleteLegacyMessageLogs();
            if (deleted > 0) {
                log.info("Cleaned up {} legacy MESSAGE rows from notification_logs", deleted);
            }
        } catch (Exception e) {
            log.warn("Failed to cleanup legacy message notifications: {}", e.getMessage());
        }
    }

    /**
     * Chỉ gửi Push Notification qua FCM (ví dụ: khi có tin nhắn chat mới),
     * KHÔNG lưu vào NotificationLog để không bị lẫn vào chuông thông báo.
     */
    public void sendPushOnlyToUser(Long userId, String title, String body, Map<String, String> data) {
        List<String> tokens = deviceTokenService.getActiveTokensForUser(userId);
        if (!tokens.isEmpty()) {
            fcmService.sendMulticastNotification(tokens, title, body, data);
        }
    }

    /**
     * Gửi notification đến 1 người dùng và lưu vào database
     */
    @Transactional
    public void sendToUser(Long userId, String type, String title, String body, Map<String, String> data) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        String dataJson = null;
        try {
            if (data != null && !data.isEmpty()) {
                dataJson = objectMapper.writeValueAsString(data);
            }
        } catch (Exception e) {
            log.warn("Failed to serialize data json: {}", e.getMessage());
        }

        // Lưu log
        NotificationLog notificationLog = new NotificationLog(user, type, title, body, dataJson);
        notificationLogRepository.save(notificationLog);

        // Gửi push notification qua FCM đến tất cả active tokens của user
        List<String> tokens = deviceTokenService.getActiveTokensForUser(userId);
        if (!tokens.isEmpty()) {
            fcmService.sendMulticastNotification(tokens, title, body, data);
        }
    }

    /**
     * Gửi notification đến nhiều người dùng (vd: cả lớp khi mở phiên điểm danh hoặc có announcement)
     */
    @Transactional
    public void sendToUsers(List<Long> userIds, String type, String title, String body, Map<String, String> data) {
        if (userIds == null || userIds.isEmpty()) return;

        List<User> users = userRepository.findAllById(userIds);
        String dataJson = null;
        try {
            if (data != null && !data.isEmpty()) {
                dataJson = objectMapper.writeValueAsString(data);
            }
        } catch (Exception e) {
            log.warn("Failed to serialize data json: {}", e.getMessage());
        }

        List<NotificationLog> logs = new ArrayList<>();
        for (User user : users) {
            logs.add(new NotificationLog(user, type, title, body, dataJson));
        }
        notificationLogRepository.saveAll(logs);

        // Gửi FCM multicast
        List<String> tokens = deviceTokenService.getActiveTokensForUsers(userIds);
        if (!tokens.isEmpty()) {
            fcmService.sendMulticastNotification(tokens, title, body, data);
        }
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(Long userId, int page, int size) {
        return notificationLogRepository.findNotificationsForUser(userId, PageRequest.of(page, size))
                .stream()
                .map(NotificationResponse::new)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationLogRepository.countUnreadNotifications(userId);
    }

    @Transactional
    public void markAsRead(Long notificationId, Long userId) {
        notificationLogRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser().getId().equals(userId)) {
                n.setIsRead(true);
                notificationLogRepository.save(n);
            }
        });
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        notificationLogRepository.markAllAsRead(userId);
    }

    @Transactional
    public void deleteNotification(Long notificationId, Long userId) {
        notificationLogRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser().getId().equals(userId)) {
                notificationLogRepository.delete(n);
            }
        });
    }
}
