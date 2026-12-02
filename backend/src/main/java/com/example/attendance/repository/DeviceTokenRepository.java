package com.example.attendance.repository;

import com.example.attendance.entity.DeviceToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể DeviceToken (mã token Firebase Cloud Messaging của thiết bị người dùng).
 * Phục vụ việc lấy danh sách token đang hoạt động để gửi thông báo đẩy (push notification) và quản lý vòng đời token.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface DeviceTokenRepository extends JpaRepository<DeviceToken, Long> {

    /**
     * Truy vấn danh sách tất cả các token thiết bị đang còn hoạt động (isActive = true) của một người dùng cụ thể.
     * Nhận vào mã người dùng (userId), lọc bảng device_tokens theo user.id và cờ isActive bằng true,
     * trả về danh sách DeviceToken để gửi thông báo đẩy tới mọi thiết bị đang đăng nhập của người dùng đó.
     * Tác giả: baodang96
     * @param userId Mã định danh của người dùng nhận thông báo
     * @return Danh sách các DeviceToken đang kích hoạt của người dùng
     * @author baodang96
     */
    List<DeviceToken> findByUserIdAndIsActiveTrue(Long userId);

    /**
     * Truy vấn danh sách tất cả các token thiết bị đang hoạt động của một nhóm nhiều người dùng cùng lúc.
     * Nhận vào danh sách mã người dùng (userIds), sử dụng mệnh đề IN kết hợp điều kiện isActive = true
     * và trả về danh sách DeviceToken phục vụ gửi thông báo đẩy hàng loạt (multicast).
     * Tác giả: baodang96
     * @param userIds Danh sách các mã định danh người dùng cần gửi thông báo
     * @return Danh sách các DeviceToken đang hoạt động của tất cả người dùng trong danh sách
     * @author baodang96
     */
    List<DeviceToken> findByUserIdInAndIsActiveTrue(List<Long> userIds);

    /**
     * Tìm kiếm bản ghi thiết bị dựa trên chuỗi mã FCM token cụ thể.
     * Nhận vào chuỗi token Firebase (fcmToken), truy vấn CSDL theo cột fcm_token
     * và trả về Optional chứa DeviceToken (dùng để cập nhật lại người dùng hoặc kích hoạt lại khi đăng nhập).
     * Tác giả: baodang96
     * @param fcmToken Chuỗi token định danh thiết bị do Firebase cấp
     * @return Đối tượng Optional chứa bản ghi DeviceToken khớp mã token
     * @author baodang96
     */
    Optional<DeviceToken> findByFcmToken(String fcmToken);

    /**
     * Xóa bản ghi thiết bị khỏi CSDL dựa trên chuỗi mã FCM token.
     * Nhận vào chuỗi fcmToken, thực hiện xóa dòng tương ứng trong bảng device_tokens
     * (thường dùng khi người dùng đăng xuất hoặc khi Firebase báo token không còn hợp lệ).
     * Tác giả: baodang96
     * @param fcmToken Chuỗi token định danh thiết bị cần xóa
     * @author baodang96
     */
    void deleteByFcmToken(String fcmToken);
}
