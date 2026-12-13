package com.example.attendance.notification.service;

import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationCreatedEvent;
import com.example.attendance.common.event.NotificationRequestedEvent;
import com.example.attendance.notification.dto.NotificationResponse;
import com.example.attendance.notification.entity.NotificationLog;
import com.example.attendance.notification.repository.NotificationLogRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationLogRepository notificationLogRepository;
    private final DeviceTokenService deviceTokenService;
    private final FCMService fcmService;
    private final ObjectMapper objectMapper;
    private final RabbitTemplate rabbitTemplate;

    public NotificationService(
            NotificationLogRepository notificationLogRepository,
            DeviceTokenService deviceTokenService,
            FCMService fcmService,
            ObjectMapper objectMapper,
            @Autowired(required = false) RabbitTemplate rabbitTemplate) {
        this.notificationLogRepository = notificationLogRepository;
        this.deviceTokenService = deviceTokenService;
        this.fcmService = fcmService;
        this.objectMapper = objectMapper;
        this.rabbitTemplate = rabbitTemplate;
    }

    @Transactional
    public void handleNotificationRequested(NotificationRequestedEvent event) {
        if (event == null || event.recipientUserIds() == null || event.recipientUserIds().isEmpty()) {
            return;
        }

        List<Long> userIds = event.recipientUserIds().stream()
                .map(Long::valueOf)
                .distinct()
                .toList();

        String dataJson = serializeData(event.data());

        if (!event.pushOnly()) {
            List<NotificationLog> logs = userIds.stream()
                    .map(uid -> new NotificationLog(uid, event.type(), event.title(), event.body(), dataJson))
                    .toList();
            List<NotificationLog> savedLogs = notificationLogRepository.saveAll(logs);
            publishCreatedEvents(savedLogs);
        }

        List<String> tokens = deviceTokenService.getActiveTokensForUsers(userIds);
        if (!tokens.isEmpty()) {
            fcmService.sendMulticastNotification(tokens, event.title(), event.body(), event.data());
        }
    }

    private void publishCreatedEvents(List<NotificationLog> savedLogs) {
        if (rabbitTemplate == null) return;
        for (NotificationLog saved : savedLogs) {
            try {
                NotificationCreatedEvent createdEvent = new NotificationCreatedEvent(
                        UUID.randomUUID().toString(),
                        String.valueOf(saved.getId()),
                        String.valueOf(saved.getUserId()),
                        saved.getType(),
                        saved.getTitle(),
                        saved.getBody(),
                        saved.getDataJson(),
                        Boolean.TRUE.equals(saved.getIsRead()),
                        saved.getCreatedAt() != null ? saved.getCreatedAt() : Instant.now()
                );
                rabbitTemplate.convertAndSend(
                        MessagingConstants.EVENTS_EXCHANGE,
                        MessagingConstants.ROUTING_KEY_NOTIFICATION_CREATED,
                        createdEvent);
            } catch (Exception ex) {
                log.warn("Could not publish NotificationCreatedEvent for notification {}: {}", saved.getId(), ex.getMessage());
            }
        }
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(Long userId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        return notificationLogRepository
                .findByUserIdAndTypeNotOrderByCreatedAtDesc(userId, "MESSAGE", PageRequest.of(page, safeSize))
                .stream()
                .map(NotificationResponse::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationLogRepository.countByUserIdAndIsReadFalseAndTypeNot(userId, "MESSAGE");
    }

    @Transactional
    public void markAsRead(Long notificationId, Long userId) {
        notificationLogRepository.findByIdAndUserId(notificationId, userId).ifPresent(n -> {
            n.setIsRead(true);
            notificationLogRepository.save(n);
        });
    }

    @Transactional
    public void markAllAsRead(Long userId) {
        notificationLogRepository.markAllAsReadByUserId(userId);
    }

    @Transactional
    public void deleteNotification(Long notificationId, Long userId) {
        notificationLogRepository.findByIdAndUserId(notificationId, userId)
                .ifPresent(notificationLogRepository::delete);
    }

    public Map<String, Object> sendTestPushToUser(Long userId) {
        List<String> tokens = deviceTokenService.getActiveTokensForUser(userId);
        int sent = fcmService.sendMulticastNotification(
                tokens,
                "Thông báo kiểm thử",
                "Kết nối push notification từ notification-service hoạt động bình thường!",
                Map.of("type", "SYSTEM"));
        return Map.of(
                "firebaseEnabled", fcmService.isFirebaseEnabled(),
                "registeredDevices", tokens.size(),
                "sentCount", sent
        );
    }

    private String serializeData(Map<String, String> data) {
        if (data == null || data.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(data);
        } catch (Exception e) {
            return null;
        }
    }
}
