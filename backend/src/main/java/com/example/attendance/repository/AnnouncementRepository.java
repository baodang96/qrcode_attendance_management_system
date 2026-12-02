package com.example.attendance.repository;

import com.example.attendance.entity.Announcement;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Announcement (thông báo từ giảng viên hoặc quản trị viên).
 * Hỗ trợ tìm kiếm thông báo theo người gửi, theo lớp học phần và lấy danh sách thông báo phân trang cho sinh viên.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {

    /**
     * Truy vấn danh sách các thông báo đã được tạo bởi một người gửi cụ thể, sắp xếp mới nhất lên đầu.
     * Nhận vào mã người gửi (senderId), truy vấn CSDL theo trường sender.id và sắp xếp giảm dần theo thời gian tạo (createdAt),
     * trả về danh sách các đối tượng Announcement.
     * Tác giả: baodang96
     * @param senderId Mã định danh của người gửi thông báo (giảng viên hoặc admin)
     * @return Danh sách thông báo của người gửi theo thứ tự thời gian giảm dần
     * @author baodang96
     */
    List<Announcement> findBySenderIdOrderByCreatedAtDesc(Long senderId);

    /**
     * Truy vấn danh sách các thông báo dành cho một sinh viên dựa trên các lớp học phần mà sinh viên đó đã đăng ký.
     * Nhận vào mã sinh viên (studentId) và thông tin phân trang (pageable), thực hiện câu lệnh JPQL kết nối (JOIN)
     * giữa Announcement, bảng liên kết lớp học phần (a.courses) và bảng đăng ký học phần (StudentEnrollment),
     * loại bỏ bản ghi trùng lặp (DISTINCT), sắp xếp giảm dần theo thời điểm tạo và trả về danh sách theo trang.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên cần lấy thông báo
     * @param pageable Đối tượng cấu hình phân trang và giới hạn số lượng bản ghi trả về
     * @return Danh sách các thông báo không trùng lặp dành cho sinh viên theo phân trang
     * @author baodang96
     */
    @Query("SELECT DISTINCT a FROM Announcement a " +
           "JOIN a.courses ac " +
           "JOIN StudentEnrollment se ON se.course.id = ac.course.id " +
           "WHERE se.student.id = :studentId " +
           "ORDER BY a.createdAt DESC")
    List<Announcement> findAnnouncementsForStudent(@Param("studentId") Long studentId, Pageable pageable);

    /**
     * Truy vấn danh sách tất cả các thông báo được gửi tới một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), thực hiện câu lệnh JPQL JOIN với danh sách lớp học phần gắn kèm thông báo,
     * lọc theo ac.course.id, loại bỏ trùng lặp (DISTINCT), sắp xếp mới nhất trước và trả về danh sách kết quả.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần lấy thông báo
     * @return Danh sách các thông báo thuộc lớp học phần sắp xếp giảm dần theo ngày tạo
     * @author baodang96
     */
    @Query("SELECT DISTINCT a FROM Announcement a " +
           "JOIN a.courses ac " +
           "WHERE ac.course.id = :courseId " +
           "ORDER BY a.createdAt DESC")
    List<Announcement> findByCourseId(@Param("courseId") Long courseId);
}
