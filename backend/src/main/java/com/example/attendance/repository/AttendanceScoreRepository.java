package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể AttendanceScore (điểm chuyên cần chi tiết của sinh viên theo từng buổi học).
 * Hỗ trợ tra cứu điểm theo phiên học, sinh viên, lớp học phần và xóa điểm theo phiên học.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface AttendanceScoreRepository extends JpaRepository<AttendanceScore, Long> {

    /**
     * Truy vấn danh sách toàn bộ bản ghi điểm chuyên cần của một buổi học (phiên điểm danh) cụ thể.
     * Nhận vào mã phiên học (sessionId), lọc trong CSDL theo trường session.id
     * và trả về danh sách các đối tượng AttendanceScore của tất cả sinh viên trong buổi đó.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @return Danh sách điểm chuyên cần thuộc phiên học đã chọn
     * @author baodang96
     */
    List<AttendanceScore> findBySessionId(Long sessionId);

    /**
     * Tìm kiếm bản ghi điểm chuyên cần của một sinh viên cụ thể trong một phiên học nhất định.
     * Nhận vào mã phiên học (sessionId) và mã sinh viên (studentId), truy vấn CSDL khớp đồng thời cả hai khóa ngoại
     * và trả về Optional chứa AttendanceScore nếu tìm thấy.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @param studentId Mã định danh của sinh viên
     * @return Đối tượng Optional chứa bản ghi điểm chuyên cần của sinh viên trong buổi học đó
     * @author baodang96
     */
    Optional<AttendanceScore> findBySessionIdAndStudentId(Long sessionId, Long studentId);

    /**
     * Truy vấn danh sách tất cả các bản ghi điểm chuyên cần của một sinh viên trên mọi môn học.
     * Nhận vào mã sinh viên (studentId), lọc dữ liệu theo trường student.id
     * và trả về danh sách AttendanceScore tương ứng.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @return Danh sách toàn bộ điểm chuyên cần của sinh viên đó
     * @author baodang96
     */
    List<AttendanceScore> findByStudentId(Long studentId);

    /**
     * Xóa toàn bộ các bản ghi điểm chuyên cần gắn với một phiên điểm danh cụ thể.
     * Nhận vào mã phiên học (sessionId), thực hiện lệnh xóa các dòng có session.id tương ứng trong bảng điểm chuyên cần
     * (thường dùng khi xóa buổi học hoặc tính toán lại toàn bộ điểm của buổi đó).
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh cần xóa điểm
     * @author baodang96
     */
    void deleteBySessionId(Long sessionId);

    /**
     * Truy vấn toàn bộ danh sách điểm chuyên cần của tất cả các buổi học thuộc một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), thực thi truy vấn JPQL đi qua quan hệ s.session.course.id
     * và trả về danh sách tất cả bản ghi AttendanceScore trong lớp học phần đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách điểm chuyên cần của toàn bộ sinh viên qua các buổi trong lớp học phần
     * @author baodang96
     */
    @Query("SELECT s FROM AttendanceScore s WHERE s.session.course.id = :courseId")
    List<AttendanceScore> findBySession_Course_Id(@Param("courseId") Long courseId);

    /**
     * Truy vấn danh sách điểm chuyên cần qua các buổi học của một sinh viên cụ thể trong một lớp học phần nhất định.
     * Nhận vào mã sinh viên (studentId) và mã lớp học phần (courseId), thực thi câu lệnh JPQL lọc theo s.student.id
     * và s.session.course.id, trả về danh sách AttendanceScore của sinh viên trong môn đó.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách điểm chuyên cần từng buổi của sinh viên trong lớp học phần chỉ định
     * @author baodang96
     */
    @Query("SELECT s FROM AttendanceScore s WHERE s.student.id = :studentId AND s.session.course.id = :courseId")
    List<AttendanceScore> findByStudentIdAndSession_Course_Id(@Param("studentId") Long studentId, @Param("courseId") Long courseId);

    // Compatibility aliases
    /**
     * Phương thức bí danh tương thích ngược để lấy danh sách điểm chuyên cần của một lớp học phần theo tên tham số cũ classGroupId.
     * Nhận vào mã nhóm lớp (classGroupId), thực thi truy vấn JPQL đối chiếu với s.session.course.id
     * và trả về danh sách các bản ghi AttendanceScore thuộc lớp học phần đó.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích cũ)
     * @return Danh sách điểm chuyên cần của lớp học phần tương ứng
     * @author baodang96
     */
    @Query("SELECT s FROM AttendanceScore s WHERE s.session.course.id = :classGroupId")
    List<AttendanceScore> findBySession_ClassGroup_Id(@Param("classGroupId") Long classGroupId);

    /**
     * Phương thức bí danh tương thích ngược để lấy điểm chuyên cần của một sinh viên trong một lớp học phần theo tham số classGroupId.
     * Nhận vào mã sinh viên (studentId) và mã nhóm lớp (classGroupId), thực thi truy vấn JPQL lọc theo s.student.id
     * và s.session.course.id, trả về danh sách AttendanceScore tìm được.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích cũ)
     * @return Danh sách điểm chuyên cần của sinh viên trong lớp học phần đó
     * @author baodang96
     */
    @Query("SELECT s FROM AttendanceScore s WHERE s.student.id = :studentId AND s.session.course.id = :classGroupId")
    List<AttendanceScore> findByStudentIdAndSession_ClassGroup_Id(@Param("studentId") Long studentId, @Param("classGroupId") Long classGroupId);
}
