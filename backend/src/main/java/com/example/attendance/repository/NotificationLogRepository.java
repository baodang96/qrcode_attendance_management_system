package com.example.attendance.repository;

import com.example.attendance.entity.NotificationLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể NotificationLog (nhật ký thông báo hiển thị trong chuông thông báo của người dùng).
 * Hỗ trợ lấy danh sách thông báo ưu tiên thông báo hệ thống/quản trị viên, đếm thông báo chưa đọc, đánh dấu đã đọc và dọn dẹp log cũ.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {

    /**
     * Truy vấn danh sách thông báo có phân trang cho một người dùng (loại trừ thông báo tin nhắn chat thông thường).
     * Nhận vào mã người dùng (userId) và đối tượng phân trang (pageable), thực thi câu lệnh JPQL lọc theo n.user.id
     * và loại bỏ loại 'MESSAGE', đồng thời ưu tiên sắp xếp các thông báo loại 'SYSTEM' hoặc có người gửi là 'ADMIN' lên trước,
     * sau đó mới sắp xếp giảm dần theo thời gian tạo (createdAt), trả về danh sách NotificationLog.
     * Tác giả: baodang96
     * @param userId Mã định danh của người dùng cần lấy danh sách thông báo
     * @param pageable Cấu hình phân trang và số lượng bản ghi mỗi lần tải
     * @return Danh sách thông báo đã được sắp xếp theo độ ưu tiên và thời gian mới nhất
     * @author baodang96
     */
    @Query("SELECT n FROM NotificationLog n WHERE n.user.id = :userId AND n.type != 'MESSAGE' " +
           "ORDER BY CASE WHEN n.type = 'SYSTEM' OR (n.dataJson LIKE '%\"senderRole\":\"ADMIN\"%') THEN 0 ELSE 1 END ASC, " +
           "n.createdAt DESC")
    List<NotificationLog> findNotificationsForUser(@Param("userId") Long userId, Pageable pageable);

    /**
     * Đếm tổng số lượng thông báo chưa đọc của một người dùng (không tính các thông báo thuộc loại tin nhắn MESSAGE).
     * Nhận vào mã người dùng (userId), thực thi câu lệnh JPQL COUNT lọc các bản ghi có n.user.id khớp,
     * trạng thái n.isRead = false và n.type khác 'MESSAGE', trả về số lượng thông báo chưa đọc kiểu long.
     * Tác giả: baodang96
     * @param userId Mã định danh của người dùng
     * @return Số lượng thông báo chưa đọc hiển thị trên huy hiệu chuông thông báo
     * @author baodang96
     */
    @Query("SELECT COUNT(n) FROM NotificationLog n WHERE n.user.id = :userId AND n.isRead = false AND n.type != 'MESSAGE'")
    long countUnreadNotifications(@Param("userId") Long userId);

    /**
     * Đánh dấu toàn bộ các thông báo chưa đọc (trừ loại MESSAGE) của một người dùng sang trạng thái đã đọc.
     * Nhận vào mã người dùng (userId), thực thi truy vấn cập nhật JPQL (@Modifying) gán n.isRead = true
     * cho tất cả thông báo chưa đọc của người dùng đó, trả về số lượng bản ghi đã được cập nhật.
     * Tác giả: baodang96
     * @param userId Mã định danh của người dùng thực hiện đánh dấu đã đọc tất cả
     * @return Số lượng bản ghi thông báo được chuyển sang trạng thái đã đọc
     * @author baodang96
     */
    @Modifying
    @Query("UPDATE NotificationLog n SET n.isRead = true WHERE n.user.id = :userId AND n.isRead = false AND n.type != 'MESSAGE'")
    int markAllAsRead(@Param("userId") Long userId);

    /**
     * Xóa bỏ toàn bộ các bản ghi nhật ký thông báo cũ mang phân loại 'MESSAGE' khỏi bảng lịch sử thông báo.
     * Không nhận tham số đầu vào, thực thi câu lệnh JPQL DELETE (@Modifying) xóa các bản ghi có n.type = 'MESSAGE'
     * để tách biệt hoàn toàn hệ thống chat với chuông thông báo, trả về số bản ghi đã xóa.
     * Tác giả: baodang96
     * @return Số lượng bản ghi nhật ký tin nhắn cũ đã bị xóa khỏi CSDL
     * @author baodang96
     */
    @Modifying
    @Query("DELETE FROM NotificationLog n WHERE n.type = 'MESSAGE'")
    int deleteLegacyMessageLogs();
}
