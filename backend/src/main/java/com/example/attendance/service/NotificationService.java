package com.example.attendance.service;

import com.example.attendance.dto.NotificationResponse;
import com.example.attendance.entity.NotificationLog;
import com.example.attendance.entity.User;
import com.example.attendance.messaging.NotificationPushMessage;
import com.example.attendance.messaging.NotificationQueuePublisher;
import com.example.attendance.repository.NotificationLogRepository;
import com.example.attendance.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Lớp dịch vụ quản lý việc gửi thông báo đẩy (Push Notification qua Firebase Cloud Messaging - FCM)
 * và lưu trữ, truy vấn, đánh dấu đã đọc hoặc xóa lịch sử thông báo của người dùng trong hệ thống.
 *
 * @author baodang96
 */
@Service
public class NotificationService {

    // Đối tượng Logger dùng để ghi nhật ký hoạt động và cảnh báo lỗi trong quá trình xử lý thông báo
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    // Repository quản lý truy vấn và lưu trữ lịch sử thông báo (NotificationLog) trong cơ sở dữ liệu
    private final NotificationLogRepository notificationLogRepository;

    // Dịch vụ quản lý và lấy danh sách FCM device token đang hoạt động của người dùng
    private final DeviceTokenService deviceTokenService;

    // Dịch vụ tích hợp trực tiếp với Firebase Cloud Messaging để phát thông báo đẩy tới thiết bị
    private final FCMService fcmService;

    // Repository quản lý truy vấn thông tin tài khoản người dùng nhận thông báo
    private final UserRepository userRepository;

    // Đối tượng ObjectMapper của Jackson dùng để tuần tự hóa (serialize) dữ liệu đính kèm Map sang chuỗi JSON
    private final ObjectMapper objectMapper;

    // Template phát bản tin WebSocket STOMP tới hàng đợi thông báo theo thời gian thực (tùy chọn)
    private final SimpMessagingTemplate messagingTemplate;

    // Publisher đẩy FCM/Expo Push Notification hàng loạt qua RabbitMQ (có Retry + DLQ)
    private NotificationQueuePublisher notificationQueuePublisher;

    @Autowired(required = false)
    public void setNotificationQueuePublisher(NotificationQueuePublisher notificationQueuePublisher) {
        this.notificationQueuePublisher = notificationQueuePublisher;
    }

    /**
     * Hàm khởi tạo dịch vụ NotificationService tương thích ngược 5 tham số.
     */
    public NotificationService(NotificationLogRepository notificationLogRepository,
                               DeviceTokenService deviceTokenService,
                               FCMService fcmService,
                               UserRepository userRepository,
                               ObjectMapper objectMapper) {
        this(notificationLogRepository, deviceTokenService, fcmService, userRepository, objectMapper, null);
    }

    /**
     * Hàm khởi tạo dịch vụ NotificationService với các dependency cần thiết thông qua Constructor Injection.
     *
     * @param notificationLogRepository repository lưu trữ lịch sử thông báo
     * @param deviceTokenService dịch vụ truy xuất token thiết bị của người dùng
     * @param fcmService dịch vụ gửi thông báo đẩy qua FCM
     * @param userRepository repository truy vấn người dùng
     * @param objectMapper bộ chuyển đổi dữ liệu đối tượng sang JSON
     * @param messagingTemplate template gửi sự kiện thông báo thời gian thực qua WebSocket
     * @author baodang96
     */
    @Autowired
    public NotificationService(NotificationLogRepository notificationLogRepository,
                               DeviceTokenService deviceTokenService,
                               FCMService fcmService,
                               UserRepository userRepository,
                               ObjectMapper objectMapper,
                               @Autowired(required = false) SimpMessagingTemplate messagingTemplate) {
        this.notificationLogRepository = notificationLogRepository;
        this.deviceTokenService = deviceTokenService;
        this.fcmService = fcmService;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Hàm tự động chạy ngay sau khi Spring khởi tạo bean NotificationService thành công.
     * Thực hiện dọn dẹp các bản ghi thông báo loại MESSAGE cũ còn tồn đọng trong bảng notification_logs
     * để tránh hiển thị lẫn tin nhắn trò chuyện vào danh sách chuông thông báo hệ thống; bắt và ghi log nếu có lỗi.
     *
     * @author baodang96
     */
    @PostConstruct
    @Transactional
    public void cleanupLegacyMessageNotifications() {
        try {
            // Số lượng bản ghi thông báo loại MESSAGE cũ đã được xóa khỏi cơ sở dữ liệu
            int deleted = notificationLogRepository.deleteLegacyMessageLogs();
            if (deleted > 0) {
                log.info("Cleaned up {} legacy MESSAGE rows from notification_logs", deleted);
            }
        } catch (Exception e) {
            log.warn("Failed to cleanup legacy message notifications: {}", e.getMessage());
        }
    }

    /**
     * Chỉ gửi Push Notification qua FCM tới tất cả các thiết bị đang hoạt động của một người dùng
     * (ví dụ: khi có tin nhắn chat mới), KHÔNG lưu vào bảng NotificationLog để không bị lẫn vào chuông thông báo.
     *
     * @param userId ID của người dùng nhận thông báo đẩy
     * @param title tiêu đề hiển thị của thông báo đẩy
     * @param body nội dung chi tiết của thông báo đẩy
     * @param data dữ liệu bổ sung dạng cặp khóa - giá trị đính kèm trong payload FCM
     * @author baodang96
     */
    public void sendPushOnlyToUser(Long userId, String title, String body, Map<String, String> data) {
        // Danh sách các FCM token thiết bị đang hoạt động của người dùng nhận thông báo
        List<String> tokens = TransactionSynchronizationManager.isActualTransactionActive()
                ? deviceTokenService.getActiveTokensForUserAfterCommit(userId)
                : deviceTokenService.getActiveTokensForUser(userId);
        if (tokens.isEmpty()) {
            log.info("No active push tokens found for user {} when dispatching push notification", userId);
            return;
        }
        fcmService.sendMulticastNotification(tokens, title, body, data);
    }

    /**
     * Gửi thông báo đến một người dùng cụ thể, đồng thời lưu lịch sử vào cơ sở dữ liệu và đẩy qua FCM.
     * Kiểm tra người dùng tồn tại, chuyển đổi map dữ liệu đính kèm thành chuỗi JSON, lưu bản ghi NotificationLog
     * vào DB, sau đó lấy tất cả token thiết bị đang hoạt động của người dùng để gửi thông báo multicast qua FCM.
     *
     * @param userId ID của người dùng nhận thông báo
     * @param type phân loại thông báo (ví dụ: SESSION_OPENED, ANNOUNCEMENT, SCORE_UPDATED, ...)
     * @param title tiêu đề thông báo
     * @param body nội dung thông báo
     * @param data dữ liệu đính kèm dạng Map để điều hướng hoặc xử lý phía client
     * @author baodang96
     */
    @Transactional
    public void sendToUser(Long userId, String type, String title, String body, Map<String, String> data) {
        // Thực thể người dùng nhận thông báo truy vấn từ DB (null nếu không tồn tại)
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        // Chuỗi JSON biểu diễn dữ liệu bổ sung đính kèm theo thông báo để lưu vào cơ sở dữ liệu
        String dataJson = null;
        try {
            if (data != null && !data.isEmpty()) {
                dataJson = objectMapper.writeValueAsString(data);
            }
        } catch (Exception e) {
            log.warn("Failed to serialize data json: {}", e.getMessage());
        }

        // Thực thể lịch sử thông báo khởi tạo cho người dùng để lưu xuống cơ sở dữ liệu
        NotificationLog notificationLog = new NotificationLog(user, type, title, body, dataJson);
        notificationLog = notificationLogRepository.save(notificationLog);
        NotificationResponse dto = new NotificationResponse(notificationLog);
        List<String> tokens = deviceTokenService.getActiveTokensForUser(userId);

        runAfterCommit(() -> {
            broadcastRealtimeNotification(userId, dto);
            dispatchMulticastSafe(tokens, title, body, data, "user " + userId);
        });
    }

    /**
     * Gửi thông báo hàng loạt đến nhiều người dùng cùng lúc (ví dụ: gửi cho cả lớp khi mở phiên điểm danh hoặc đăng thông báo mới).
     * Kiểm tra danh sách ID đầu vào, truy vấn danh sách người dùng hợp lệ, chuyển đổi dữ liệu đính kèm sang chuỗi JSON,
     * tạo và lưu hàng loạt bản ghi NotificationLog vào DB, sau đó gom toàn bộ active token của nhóm người dùng để gửi FCM multicast một lần.
     *
     * @param userIds danh sách ID của các người dùng cần nhận thông báo
     * @param type loại thông báo hệ thống
     * @param title tiêu đề của thông báo
     * @param body nội dung chi tiết của thông báo
     * @param data dữ liệu đính kèm dạng Map gửi kèm trong thông báo
     * @author baodang96
     */
    @Transactional
    public void sendToUsers(List<Long> userIds, String type, String title, String body, Map<String, String> data) {
        if (userIds == null || userIds.isEmpty()) return;

        // Danh sách các thực thể người dùng tìm được trong cơ sở dữ liệu tương ứng với danh sách userIds
        List<User> users = userRepository.findAllById(userIds);
        // Chuỗi JSON được tuần tự hóa từ map dữ liệu đính kèm để lưu chung cho các bản ghi thông báo
        String dataJson = null;
        try {
            if (data != null && !data.isEmpty()) {
                dataJson = objectMapper.writeValueAsString(data);
            }
        } catch (Exception e) {
            log.warn("Failed to serialize data json: {}", e.getMessage());
        }

        // Danh sách các đối tượng lịch sử thông báo chuẩn bị lưu hàng loạt vào cơ sở dữ liệu
        List<NotificationLog> logs = new ArrayList<>();
        // Duyệt qua từng người dùng hợp lệ để khởi tạo bản ghi thông báo tương ứng
        for (User user : users) {
            logs.add(new NotificationLog(user, type, title, body, dataJson));
        }
        List<NotificationLog> savedLogs = notificationLogRepository.saveAll(logs);

        List<Map.Entry<Long, NotificationResponse>> realtimePayloads = savedLogs.stream()
                .map(savedLog -> Map.entry(savedLog.getUser().getId(), new NotificationResponse(savedLog)))
                .collect(Collectors.toList());

        List<String> tokens = deviceTokenService.getActiveTokensForUsers(userIds);
        if (tokens.isEmpty()) {
            log.info("No active push tokens found for {} users (type={})", userIds.size(), type);
        }

        runAfterCommit(() -> {
            for (Map.Entry<Long, NotificationResponse> entry : realtimePayloads) {
                broadcastRealtimeNotification(entry.getKey(), entry.getValue());
            }
            dispatchBulkPushAsyncOrFallback(tokens, type, title, body, data, userIds.size() + " users");
        });
    }

    /**
     * Gửi push notification thử nghiệm trực tiếp qua FCM/Expo tới các thiết bị đã đăng ký của chính người dùng
     * và trả về thông tin chẩn đoán trạng thái Firebase + loại token đang hoạt động.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> sendTestPushToUser(Long userId) {
        List<String> tokens = deviceTokenService.getActiveTokensForUser(userId);
        int nativeFcmCount = 0;
        int expoCount = 0;
        int mockCount = 0;
        for (String t : tokens) {
            if (t == null || t.isBlank() || t.contains("mock")) {
                mockCount++;
            } else if (t.startsWith("ExponentPushToken") || t.startsWith("ExpoPushToken")) {
                expoCount++;
            } else {
                nativeFcmCount++;
            }
        }

        boolean firebaseEnabled = fcmService.isFirebaseEnabled();
        int sentCount = 0;
        if (!tokens.isEmpty()) {
            sentCount = fcmService.sendMulticastNotification(
                    tokens,
                    "🔔 Kiểm tra Push từ Server",
                    "Nếu thấy thông báo này khi app đang đóng/khóa màn hình thì FCM đã hoạt động bình thường.",
                    Map.of("type", "ANNOUNCEMENT")
            );
        }

        String summary;
        if (!firebaseEnabled) {
            summary = "Backend chưa nạp được Firebase credentials (đang chạy mock). Cần kiểm tra firebase-service-account.json và rebuild container backend.";
        } else if (tokens.isEmpty()) {
            summary = "Tài khoản chưa có device token nào đang hoạt động trên server.";
        } else if (nativeFcmCount == 0 && expoCount == 0) {
            summary = "Thiết bị chỉ đang đăng ký mock token, không thể nhận FCM thật (kiểm tra google-services.json khi build APK).";
        } else if (sentCount == 0) {
            summary = "Firebase từ chối gửi tới token hiện tại (kiểm tra log backend hoặc cấp quyền thông báo/tối ưu pin).";
        } else {
            summary = "Đã gửi FCM thành công tới " + sentCount + " thiết bị.";
        }

        return Map.of(
                "firebaseEnabled", firebaseEnabled,
                "activeTokenCount", tokens.size(),
                "nativeFcmCount", nativeFcmCount,
                "expoCount", expoCount,
                "mockCount", mockCount,
                "sentCount", sentCount,
                "message", summary
        );
    }

    private void dispatchBulkPushAsyncOrFallback(
            List<String> tokens, String type, String title, String body, Map<String, String> data, String targetDesc) {
        if (tokens == null || tokens.isEmpty()) {
            return;
        }
        if (notificationQueuePublisher != null && notificationQueuePublisher.isEnabled()) {
            NotificationPushMessage msg = new NotificationPushMessage(
                    List.copyOf(tokens),
                    type,
                    title,
                    body,
                    data != null ? Map.copyOf(data) : Map.of(),
                    targetDesc,
                    Instant.now()
            );
            if (notificationQueuePublisher.publishPushNotification(msg)) {
                return;
            }
        }
        dispatchMulticastSafe(tokens, title, body, data, targetDesc);
    }

    private void dispatchMulticastSafe(List<String> tokens, String title, String body, Map<String, String> data, String targetDesc) {
        if (tokens == null || tokens.isEmpty()) {
            return;
        }
        try {
            fcmService.sendMulticastNotification(tokens, title, body, data);
        } catch (Exception e) {
            log.warn("Failed to dispatch multicast push to {}: {}", targetDesc, e.getMessage());
        }
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private void broadcastRealtimeNotification(Long userId, NotificationResponse dto) {
        if (messagingTemplate == null || userId == null || dto == null) {
            return;
        }
        try {
            messagingTemplate.convertAndSend("/queue/notifications/" + userId, dto);
        } catch (Exception e) {
            log.warn("Failed to broadcast notification {} via WebSocket to user {}: {}",
                    dto.getId(), userId, e.getMessage());
        }
    }

    /**
     * Truy vấn danh sách thông báo của một người dùng có phân trang, sắp xếp theo thứ tự mới nhất từ repository
     * và chuyển đổi từng bản ghi NotificationLog sang đối tượng DTO NotificationResponse.
     *
     * @param userId ID của người dùng cần lấy danh sách thông báo
     * @param page chỉ số trang cần lấy (bắt đầu từ 0)
     * @param size số lượng bản ghi thông báo tối đa trên mỗi trang
     * @return danh sách đối tượng NotificationResponse của trang yêu cầu
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(Long userId, int page, int size) {
        return notificationLogRepository.findNotificationsForUser(userId, PageRequest.of(page, size))
                .stream()
                .map(NotificationResponse::new)
                .collect(Collectors.toList());
    }

    /**
     * Đếm tổng số lượng thông báo chưa đọc của một người dùng cụ thể để hiển thị huy hiệu (badge) trên giao diện.
     *
     * @param userId ID của người dùng cần kiểm tra số thông báo chưa đọc
     * @return số lượng thông báo có trạng thái chưa đọc của người dùng
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationLogRepository.countUnreadNotifications(userId);
    }

    /**
     * Đánh dấu một thông báo cụ thể là đã đọc.
     * Tìm thông báo theo notificationId, kiểm tra quyền sở hữu (ID người nhận của thông báo phải trùng khớp với userId)
     * rồi mới cập nhật cờ isRead thành true và lưu lại vào cơ sở dữ liệu.
     *
     * @param notificationId ID của bản ghi thông báo cần đánh dấu đã đọc
     * @param userId ID của người dùng đang thực hiện thao tác (dùng để kiểm tra quyền sở hữu)
     * @author baodang96
     */
    @Transactional
    public void markAsRead(Long notificationId, Long userId) {
        notificationLogRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser().getId().equals(userId)) {
                n.setIsRead(true);
                notificationLogRepository.save(n);
            }
        });
    }

    /**
     * Đánh dấu tất cả các thông báo chưa đọc của một người dùng thành đã đọc thông qua câu lệnh cập nhật hàng loạt tại repository.
     *
     * @param userId ID của người dùng muốn đánh dấu đã đọc toàn bộ thông báo
     * @author baodang96
     */
    @Transactional
    public void markAllAsRead(Long userId) {
        notificationLogRepository.markAllAsRead(userId);
    }

    /**
     * Xóa một bản ghi thông báo cụ thể khỏi lịch sử thông báo của người dùng.
     * Truy vấn thông báo theo notificationId, xác thực thông báo đó thuộc về đúng userId yêu cầu rồi mới thực hiện xóa khỏi DB.
     *
     * @param notificationId ID của bản ghi thông báo cần xóa
     * @param userId ID của người dùng thực hiện yêu cầu xóa (đảm bảo chỉ xóa thông báo của chính mình)
     * @author baodang96
     */
    @Transactional
    public void deleteNotification(Long notificationId, Long userId) {
        notificationLogRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser().getId().equals(userId)) {
                notificationLogRepository.delete(n);
            }
        });
    }
}
