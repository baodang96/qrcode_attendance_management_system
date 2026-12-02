package com.example.attendance.repository;

import com.example.attendance.entity.Message;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Message (tin nhắn trao đổi bên trong một cuộc trò chuyện).
 * Hỗ trợ tải lịch sử tin nhắn, phân trang tin nhắn, lấy tin nhắn cuối cùng, đếm tin chưa đọc và đánh dấu đã đọc hàng loạt.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface MessageRepository extends JpaRepository<Message, Long> {

    /**
     * Truy vấn toàn bộ danh sách tin nhắn trong một cuộc trò chuyện theo thứ tự thời gian gửi tăng dần.
     * Nhận vào mã cuộc trò chuyện (conversationId), lọc theo conversation.id và sắp xếp createdAt từ cũ đến mới,
     * trả về danh sách Message để hiển thị luồng hội thoại tuần tự.
     * Tác giả: baodang96
     * @param conversationId Mã định danh của cuộc trò chuyện
     * @return Danh sách toàn bộ tin nhắn sắp xếp tăng dần theo thời điểm tạo
     * @author baodang96
     */
    List<Message> findByConversationIdOrderByCreatedAtAsc(Long conversationId);

    /**
     * Truy vấn danh sách tin nhắn trong một cuộc trò chuyện có phân trang, sắp xếp từ mới nhất về cũ nhất.
     * Nhận vào mã cuộc trò chuyện (conversationId) và cấu hình phân trang (pageable), lọc theo conversation.id,
     * sắp xếp createdAt giảm dần và trả về danh sách Message của trang yêu cầu (hỗ trợ tải dần tin nhắn cũ).
     * Tác giả: baodang96
     * @param conversationId Mã định danh của cuộc trò chuyện
     * @param pageable Đối tượng phân trang quy định số trang và kích thước trang
     * @return Danh sách tin nhắn theo trang sắp xếp giảm dần theo thời gian tạo
     * @author baodang96
     */
    List<Message> findByConversationIdOrderByCreatedAtDesc(Long conversationId, Pageable pageable);

    /**
     * Lấy tin nhắn mới nhất (cuối cùng) được gửi trong một cuộc trò chuyện cụ thể.
     * Nhận vào mã cuộc trò chuyện (conversationId), sắp xếp các tin nhắn thuộc cuộc trò chuyện giảm dần theo createdAt,
     * lấy bản ghi đầu tiên và trả về Optional chứa Message (dùng hiển thị bản xem trước ngoài danh sách hội thoại).
     * Tác giả: baodang96
     * @param conversationId Mã định danh của cuộc trò chuyện
     * @return Đối tượng Optional chứa tin nhắn gần nhất của cuộc trò chuyện
     * @author baodang96
     */
    Optional<Message> findFirstByConversationIdOrderByCreatedAtDesc(Long conversationId);

    /**
     * Đếm số lượng tin nhắn chưa đọc trong một cuộc trò chuyện mà người gửi không phải là người dùng hiện tại.
     * Nhận vào mã cuộc trò chuyện (conversationId) và mã người dùng đang xem (senderId cần loại trừ),
     * đếm các bản ghi thỏa mãn conversation.id khớp, sender.id khác tham số truyền vào và isRead = false, trả về tổng số tin chưa đọc.
     * Tác giả: baodang96
     * @param conversationId Mã định danh của cuộc trò chuyện
     * @param senderId Mã định danh của người dùng hiện tại (để chỉ đếm tin nhắn do đối phương gửi tới)
     * @return Số lượng tin nhắn chưa đọc từ phía người đối thoại
     * @author baodang96
     */
    long countByConversationIdAndSenderIdNotAndIsReadFalse(Long conversationId, Long senderId);

    /**
     * Đánh dấu tất cả tin nhắn chưa đọc do đối phương gửi trong cuộc trò chuyện thành đã đọc (isRead = true).
     * Nhận vào mã cuộc trò chuyện (conversationId) và mã người đọc (readerId), thực thi câu lệnh JPQL UPDATE có gắn @Modifying
     * cập nhật trường m.isRead = true cho mọi tin nhắn thuộc cuộc hội thoại mà người gửi khác readerId và đang chưa đọc,
     * trả về số lượng dòng bản ghi đã được cập nhật.
     * Tác giả: baodang96
     * @param conversationId Mã định danh của cuộc trò chuyện cần đánh dấu đã đọc
     * @param readerId Mã định danh của người dùng đang mở đọc cuộc trò chuyện
     * @return Số lượng tin nhắn đã được chuyển trạng thái sang đã đọc
     * @author baodang96
     */
    @Modifying
    @Query("UPDATE Message m SET m.isRead = true WHERE m.conversation.id = :conversationId AND m.sender.id <> :readerId AND m.isRead = false")
    int markAllAsRead(@Param("conversationId") Long conversationId, @Param("readerId") Long readerId);
}
