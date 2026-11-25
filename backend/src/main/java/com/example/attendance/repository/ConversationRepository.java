package com.example.attendance.repository;

import com.example.attendance.entity.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Conversation (cuộc trò chuyện nhắn tin giữa sinh viên và giảng viên theo lớp học phần).
 * Hỗ trợ tìm cuộc hội thoại giữa cặp sinh viên - học phần, hoặc liệt kê danh sách hội thoại theo người dùng.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    /**
     * Tìm kiếm cuộc trò chuyện duy nhất giữa một sinh viên và giảng viên trong phạm vi một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId) và mã sinh viên (studentId), truy vấn CSDL khớp đồng thời cả hai trường
     * và trả về Optional chứa Conversation nếu cuộc trò chuyện đã được khởi tạo trước đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @param studentId Mã định danh của sinh viên tham gia trò chuyện
     * @return Đối tượng Optional chứa cuộc trò chuyện nếu tồn tại
     * @author baodang96
     */
    Optional<Conversation> findByCourseIdAndStudentId(Long courseId, Long studentId);

    /**
     * Truy vấn danh sách các cuộc trò chuyện của một sinh viên, sắp xếp theo thời điểm cập nhật tin nhắn mới nhất.
     * Nhận vào mã sinh viên (studentId), lọc theo student.id, sắp xếp giảm dần theo trường updatedAt
     * và trả về danh sách Conversation để hiển thị hộp thư của sinh viên.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @return Danh sách cuộc trò chuyện của sinh viên sắp xếp mới nhất lên đầu
     * @author baodang96
     */
    List<Conversation> findByStudentIdOrderByUpdatedAtDesc(Long studentId);

    /**
     * Truy vấn danh sách các cuộc trò chuyện của một giảng viên, sắp xếp theo thời điểm cập nhật tin nhắn mới nhất.
     * Nhận vào mã giảng viên (lecturerId), lọc theo lecturer.id, sắp xếp giảm dần theo trường updatedAt
     * và trả về danh sách Conversation để hiển thị hộp thư của giảng viên.
     * Tác giả: baodang96
     * @param lecturerId Mã định danh của giảng viên
     * @return Danh sách cuộc trò chuyện của giảng viên sắp xếp mới nhất lên đầu
     * @author baodang96
     */
    List<Conversation> findByLecturerIdOrderByUpdatedAtDesc(Long lecturerId);

    /**
     * Truy vấn tất cả các cuộc trò chuyện mà một người dùng bất kỳ tham gia (dù với vai trò sinh viên hay giảng viên).
     * Nhận vào mã người dùng (userId), thực thi truy vấn JPQL kiểm tra điều kiện HOẶC giữa c.student.id và c.lecturer.id,
     * sắp xếp giảm dần theo updatedAt và trả về danh sách Conversation tương ứng.
     * Tác giả: baodang96
     * @param userId Mã định danh của người dùng cần lấy danh sách hội thoại
     * @return Danh sách mọi cuộc trò chuyện liên quan đến người dùng theo thứ tự cập nhật mới nhất
     * @author baodang96
     */
    @Query("SELECT c FROM Conversation c WHERE c.student.id = :userId OR c.lecturer.id = :userId ORDER BY c.updatedAt DESC")
    List<Conversation> findAllByUserId(@Param("userId") Long userId);

    /**
     * Truy vấn danh sách toàn bộ các cuộc trò chuyện gắn với một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), lọc dữ liệu theo trường course.id trong CSDL
     * và trả về danh sách Conversation thuộc lớp học phần đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách các cuộc trò chuyện thuộc lớp học phần chỉ định
     * @author baodang96
     */
    List<Conversation> findByCourseId(Long courseId);
}
