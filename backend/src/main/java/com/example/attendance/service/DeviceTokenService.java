package com.example.attendance.service;

import com.example.attendance.dto.DeviceTokenRequest;
import com.example.attendance.entity.DeviceToken;
import com.example.attendance.entity.User;
import com.example.attendance.repository.DeviceTokenRepository;
import com.example.attendance.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Dịch vụ quản lý mã thông báo thiết bị Firebase Cloud Messaging (FCM Device Token) của người dùng
 * nhằm phục vụ việc đăng ký nhận thông báo đẩy, hủy kích hoạt khi đăng xuất và truy xuất danh sách token đang hoạt động.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class DeviceTokenService {

    // Bộ ghi log theo dõi các sự kiện đăng ký và vô hiệu hóa FCM token của thiết bị
    private static final Logger log = LoggerFactory.getLogger(DeviceTokenService.class);

    // Repository thao tác lưu trữ và truy vấn thực thể DeviceToken trong cơ sở dữ liệu
    private final DeviceTokenRepository deviceTokenRepository;
    // Repository truy vấn thông tin tài khoản người dùng sở hữu thiết bị
    private final UserRepository userRepository;

    /**
     * Khởi tạo DeviceTokenService với DeviceTokenRepository và UserRepository thông qua Dependency Injection.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public DeviceTokenService(DeviceTokenRepository deviceTokenRepository, UserRepository userRepository) {
        this.deviceTokenRepository = deviceTokenRepository;
        this.userRepository = userRepository;
    }

    /**
     * Đăng ký mới hoặc cập nhật lại FCM token cho thiết bị của một người dùng cụ thể.
     * Cách hoạt động:
     * 1. Tìm kiếm người dùng theo userId (ném lỗi nếu không tìm thấy).
     * 2. Kiểm tra xem chuỗi fcmToken đã tồn tại trong DB chưa; nếu có thì tái sử dụng bản ghi cũ, nếu chưa thì tạo đối tượng DeviceToken mới.
     * 3. Gán lại người dùng sở hữu, chuỗi fcmToken, thông tin thiết bị (nếu có), bật cờ hoạt động (isActive = true), cập nhật thời gian và lưu vào DB.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void registerToken(Long userId, DeviceTokenRequest request) {
        if (request == null || request.getFcmToken() == null || request.getFcmToken().isBlank()) {
            return;
        }
        String fcmToken = request.getFcmToken().trim();

        // Thực thể người dùng đang đăng nhập cần liên kết với FCM token của thiết bị
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));

        try {
            upsertDeviceToken(user, fcmToken, request.getDeviceInfo());
        } catch (DataIntegrityViolationException ex) {
            log.debug("Concurrent FCM token insert detected for user {}, retrying update", userId);
            upsertDeviceToken(user, fcmToken, request.getDeviceInfo());
        }
    }

    private void upsertDeviceToken(User user, String fcmToken, String deviceInfo) {
        // Thực thể DeviceToken hiện có ứng với mã FCM hoặc đối tượng mới nếu thiết bị lần đầu đăng ký
        DeviceToken token = deviceTokenRepository.findByFcmToken(fcmToken)
                .orElse(new DeviceToken());

        token.setUser(user);
        token.setFcmToken(fcmToken);
        if (deviceInfo != null) {
            token.setDeviceInfo(deviceInfo);
        }
        token.setIsActive(true);
        token.setUpdatedAt(Instant.now());

        deviceTokenRepository.save(token);
        log.info("Registered FCM token for user {}: {}", user.getId(), fcmToken.substring(0, Math.min(15, fcmToken.length())) + "...");
    }

    /**
     * Vô hiệu hóa một FCM token khi người dùng đăng xuất hoặc thu hồi quyền nhận thông báo đẩy trên thiết bị.
     * Cách hoạt động: Tìm kiếm bản ghi DeviceToken theo chuỗi fcmToken; nếu tồn tại thì đặt cờ isActive thành false, cập nhật mốc thời gian updatedAt và lưu lại vào DB.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public void unregisterToken(String fcmToken) {
        if (fcmToken == null || fcmToken.isBlank()) {
            return;
        }
        deviceTokenRepository.findByFcmToken(fcmToken.trim()).ifPresent(token -> {
            token.setIsActive(false);
            token.setUpdatedAt(Instant.now());
            deviceTokenRepository.save(token);
            log.info("Deactivated FCM token: {}", fcmToken.substring(0, Math.min(15, fcmToken.length())) + "...");
        });
    }

    /**
     * Vô hiệu hóa hàng loạt các push token không còn hợp lệ (UNREGISTERED / INVALID_ARGUMENT / DeviceNotRegistered).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void deactivateTokens(Collection<String> fcmTokens) {
        if (fcmTokens == null || fcmTokens.isEmpty()) {
            return;
        }
        for (String fcmToken : fcmTokens) {
            if (fcmToken == null || fcmToken.isBlank()) {
                continue;
            }
            deviceTokenRepository.findByFcmToken(fcmToken).ifPresent(token -> {
                if (Boolean.TRUE.equals(token.getIsActive())) {
                    token.setIsActive(false);
                    token.setUpdatedAt(Instant.now());
                    deviceTokenRepository.save(token);
                    log.info("Auto-deactivated invalid push token: {}",
                            fcmToken.substring(0, Math.min(15, fcmToken.length())) + "...");
                }
            });
        }
    }

    /**
     * Lấy danh sách tất cả các chuỗi FCM token đang hoạt động (isActive = true) của một người dùng.
     * Cách hoạt động: Truy vấn các bản ghi DeviceToken đang kích hoạt theo userId, trích xuất chuỗi fcmToken và loại bỏ các giá trị trùng lặp.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUser(Long userId) {
        return deviceTokenRepository.findByUserIdAndIsActiveTrue(userId)
                .stream()
                .map(DeviceToken::getFcmToken)
                .distinct()
                .collect(Collectors.toList());
    }

    /**
     * Phiên bản mở transaction đọc mới hoàn toàn, an toàn khi gọi bên trong callback afterCommit().
     */
    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public List<String> getActiveTokensForUserAfterCommit(Long userId) {
        return getActiveTokensForUser(userId);
    }

    /**
     * Lấy danh sách tất cả các chuỗi FCM token đang hoạt động của một tập hợp nhiều người dùng cùng lúc.
     * Cách hoạt động: Truy vấn hàng loạt các bản ghi DeviceToken có isActive = true thuộc danh sách userIds, ánh xạ sang chuỗi fcmToken và lọc bỏ trùng lặp để gửi thông báo hàng loạt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<String> getActiveTokensForUsers(List<Long> userIds) {
        return deviceTokenRepository.findByUserIdInAndIsActiveTrue(userIds)
                .stream()
                .map(DeviceToken::getFcmToken)
                .distinct()
                .collect(Collectors.toList());
    }
}
