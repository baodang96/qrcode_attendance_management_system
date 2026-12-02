package com.example.attendance.repository;

import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể ClassSession (phiên điểm danh thực tế của một buổi học).
 * Hỗ trợ tra cứu phiên học theo lớp học phần, giảng viên, trạng thái phiên, mã QR token và tiết học lịch trình.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, Long> {

    /**
     * Truy vấn danh sách tất cả các phiên điểm danh thuộc một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), lọc dữ liệu theo trường course.id trong CSDL
     * và trả về danh sách các đối tượng ClassSession tương ứng.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách các phiên điểm danh của lớp học phần đó
     * @author baodang96
     */
    List<ClassSession> findByCourseId(Long courseId);

    /**
     * Truy vấn danh sách các phiên điểm danh thuộc một tập hợp nhiều lớp học phần khác nhau.
     * Nhận vào tập hợp mã lớp học phần (courseIds), thực hiện mệnh đề IN trên cột course_id
     * và trả về danh sách toàn bộ ClassSession thuộc các lớp học phần đó.
     * Tác giả: baodang96
     * @param courseIds Tập hợp các mã định danh lớp học phần cần truy vấn
     * @return Danh sách các phiên điểm danh thuộc tập lớp học phần đã cho
     * @author baodang96
     */
    List<ClassSession> findByCourseIdIn(Collection<Long> courseIds);

    /**
     * Truy vấn danh sách phiên điểm danh của một lớp học phần và sắp xếp tăng dần theo thời gian bắt đầu.
     * Nhận vào mã lớp học phần (courseId), lọc theo course.id, sắp xếp trường startedAt từ cũ nhất đến mới nhất
     * và trả về danh sách ClassSession theo trình tự thời gian buổi học.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách phiên điểm danh sắp xếp tăng dần theo thời điểm bắt đầu
     * @author baodang96
     */
    List<ClassSession> findByCourseIdOrderByStartedAtAsc(Long courseId);

    /**
     * Truy vấn danh sách phiên điểm danh của một lớp học phần và sắp xếp giảm dần theo thời gian bắt đầu.
     * Nhận vào mã lớp học phần (courseId), lọc theo course.id, sắp xếp trường startedAt từ mới nhất xuống cũ nhất
     * và trả về danh sách ClassSession để ưu tiên hiển thị các buổi học gần nhất.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách phiên điểm danh sắp xếp giảm dần theo thời điểm bắt đầu
     * @author baodang96
     */
    List<ClassSession> findByCourseIdOrderByStartedAtDesc(Long courseId);

    /**
     * Truy vấn danh sách tất cả các phiên điểm danh do một giảng viên cụ thể khởi tạo hoặc phụ trách.
     * Nhận vào mã giảng viên (lecturerId), lọc các bản ghi trong CSDL theo trường lecturer.id
     * và trả về danh sách ClassSession của giảng viên đó.
     * Tác giả: baodang96
     * @param lecturerId Mã định danh của giảng viên
     * @return Danh sách các phiên điểm danh của giảng viên
     * @author baodang96
     */
    List<ClassSession> findByLecturerId(Long lecturerId);

    /**
     * Truy vấn danh sách phiên điểm danh của một giảng viên và sắp xếp mới nhất lên đầu theo thời gian bắt đầu.
     * Nhận vào mã giảng viên (lecturerId), lọc theo lecturer.id, sắp xếp giảm dần theo trường startedAt
     * và trả về danh sách ClassSession.
     * Tác giả: baodang96
     * @param lecturerId Mã định danh của giảng viên
     * @return Danh sách phiên điểm danh của giảng viên sắp xếp giảm dần theo thời gian bắt đầu
     * @author baodang96
     */
    List<ClassSession> findByLecturerIdOrderByStartedAtDesc(Long lecturerId);

    /**
     * Truy vấn toàn bộ các phiên điểm danh trong hệ thống và sắp xếp giảm dần theo thời gian bắt đầu.
     * Không nhận tham số đầu vào, lấy toàn bộ bản ghi từ bảng class_sessions sắp xếp mới nhất trước
     * và trả về danh sách ClassSession (thường dùng cho trang quản trị).
     * Tác giả: baodang96
     * @return Danh sách tất cả phiên điểm danh trong hệ thống theo thứ tự mới nhất trước
     * @author baodang96
     */
    List<ClassSession> findAllByOrderByStartedAtDesc();

    /**
     * Truy vấn danh sách các phiên điểm danh đang ở một trạng thái hoạt động cụ thể (ví dụ ACTIVE hoặc CLOSED).
     * Nhận vào giá trị enum trạng thái phiên (status), lọc CSDL theo cột status
     * và trả về danh sách các ClassSession khớp trạng thái (hỗ trợ tiến trình tự động đóng phiên hết hạn).
     * Tác giả: baodang96
     * @param status Trạng thái của phiên điểm danh cần lọc (SessionStatus)
     * @return Danh sách các phiên điểm danh mang trạng thái chỉ định
     * @author baodang96
     */
    List<ClassSession> findByStatus(SessionStatus status);

    /**
     * Tìm kiếm phiên điểm danh tương ứng với chuỗi mã QR token hiện hành khi sinh viên quét mã.
     * Nhận vào chuỗi token từ mã QR (qrToken), truy vấn CSDL theo cột qr_token
     * và trả về Optional chứa ClassSession nếu mã token hợp lệ và khớp với một phiên học.
     * Tác giả: baodang96
     * @param qrToken Chuỗi mã định danh bảo mật được nhúng trong mã QR điểm danh
     * @return Đối tượng Optional chứa phiên điểm danh tương ứng với mã QR
     * @author baodang96
     */
    Optional<ClassSession> findByQrToken(String qrToken);

    /**
     * Kiểm tra xem một buổi học theo lịch trình (CourseLesson) đã được mở phiên điểm danh hay chưa.
     * Nhận vào mã buổi học lịch trình (lessonId), kiểm tra sự tồn tại bản ghi theo trường lesson.id
     * và trả về true nếu đã có phiên điểm danh gắn với buổi học đó, ngược lại false.
     * Tác giả: baodang96
     * @param lessonId Mã định danh của buổi học trong thời khóa biểu (CourseLesson)
     * @return Giá trị boolean cho biết buổi học đã được tạo phiên điểm danh hay chưa
     * @author baodang96
     */
    boolean existsByLessonId(Long lessonId);

    /**
     * Tìm kiếm phiên điểm danh được liên kết với một buổi học cụ thể trong thời khóa biểu.
     * Nhận vào mã buổi học lịch trình (lessonId), truy vấn CSDL theo trường lesson.id
     * và trả về Optional chứa ClassSession của buổi học đó nếu đã được khởi tạo.
     * Tác giả: baodang96
     * @param lessonId Mã định danh của buổi học trong thời khóa biểu (CourseLesson)
     * @return Đối tượng Optional chứa phiên điểm danh gắn với buổi học
     * @author baodang96
     */
    Optional<ClassSession> findByLessonId(Long lessonId);

    // Compatibility aliases
    /**
     * Phương thức bí danh tương thích ngược để lấy danh sách phiên điểm danh theo tham số classGroupId.
     * Nhận vào classGroupId, thực thi câu lệnh JPQL lọc ClassSession theo trường s.course.id
     * và trả về danh sách các phiên học tương ứng.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (tương thích tên tham số cũ)
     * @return Danh sách các phiên điểm danh thuộc lớp học phần
     * @author baodang96
     */
    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId")
    List<ClassSession> findByClassGroupId(@Param("classGroupId") Long classGroupId);

    /**
     * Phương thức bí danh tương thích ngược để lấy danh sách phiên điểm danh tăng dần theo thời gian bắt đầu dựa trên classGroupId.
     * Nhận vào classGroupId, thực thi câu lệnh JPQL lọc theo s.course.id kèm mệnh đề ORDER BY s.startedAt ASC
     * và trả về danh sách ClassSession theo thứ tự từ buổi đầu đến buổi cuối.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (tương thích tên tham số cũ)
     * @return Danh sách phiên điểm danh sắp xếp tăng dần theo thời điểm bắt đầu
     * @author baodang96
     */
    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId ORDER BY s.startedAt ASC")
    List<ClassSession> findByClassGroupIdOrderByStartedAtAsc(@Param("classGroupId") Long classGroupId);

    /**
     * Phương thức bí danh tương thích ngược để lấy danh sách phiên điểm danh giảm dần theo thời gian bắt đầu dựa trên classGroupId.
     * Nhận vào classGroupId, thực thi câu lệnh JPQL lọc theo s.course.id kèm mệnh đề ORDER BY s.startedAt DESC
     * và trả về danh sách ClassSession theo thứ tự từ mới nhất đến cũ nhất.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (tương thích tên tham số cũ)
     * @return Danh sách phiên điểm danh sắp xếp giảm dần theo thời điểm bắt đầu
     * @author baodang96
     */
    @Query("SELECT s FROM ClassSession s WHERE s.course.id = :classGroupId ORDER BY s.startedAt DESC")
    List<ClassSession> findByClassGroupIdOrderByStartedAtDesc(@Param("classGroupId") Long classGroupId);
}
