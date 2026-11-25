package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceScoreConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể AttendanceScoreConfig (cấu hình thang điểm chuyên cần theo lớp học phần).
 * Cung cấp các phương thức tra cứu và kiểm tra tồn tại cấu hình điểm cho từng học phần, kèm các bí danh tương thích ngược.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface AttendanceScoreConfigRepository extends JpaRepository<AttendanceScoreConfig, Long> {

    /**
     * Tìm kiếm cấu hình tính điểm chuyên cần của một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), truy vấn CSDL theo trường course.id
     * và trả về Optional chứa đối tượng AttendanceScoreConfig nếu đã được thiết lập.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Đối tượng Optional chứa cấu hình điểm chuyên cần của lớp học phần đó
     * @author baodang96
     */
    Optional<AttendanceScoreConfig> findByCourseId(Long courseId);

    /**
     * Kiểm tra xem một lớp học phần đã có cấu hình điểm chuyên cần hay chưa.
     * Nhận vào mã lớp học phần (courseId), kiểm tra sự tồn tại bản ghi theo trường course.id trong CSDL
     * và trả về true nếu đã tồn tại, ngược lại trả về false.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần kiểm tra
     * @return Giá trị boolean xác nhận cấu hình điểm chuyên cần đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByCourseId(Long courseId);

    // Compatibility aliases
    /**
     * Phương thức bí danh tương thích ngược để tìm cấu hình điểm chuyên cần theo mã nhóm lớp (ánh xạ tới course.id).
     * Nhận vào tham số classGroupId, thực thi truy vấn JPQL lọc AttendanceScoreConfig theo c.course.id
     * và trả về Optional chứa cấu hình tìm được.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (tương thích tên gọi cũ classGroupId)
     * @return Đối tượng Optional chứa cấu hình điểm chuyên cần tương ứng
     * @author baodang96
     */
    @Query("SELECT c FROM AttendanceScoreConfig c WHERE c.course.id = :classGroupId")
    Optional<AttendanceScoreConfig> findByClassGroupId(@Param("classGroupId") Long classGroupId);

    /**
     * Phương thức bí danh tương thích ngược để kiểm tra sự tồn tại của cấu hình điểm chuyên cần theo mã nhóm lớp.
     * Nhận vào tham số classGroupId, thực thi câu lệnh JPQL đếm số lượng bản ghi khớp c.course.id lớn hơn 0
     * và trả về kết quả boolean tương ứng.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (tương thích tên gọi cũ classGroupId)
     * @return Giá trị true nếu có ít nhất một cấu hình gắn với lớp học phần này, ngược lại false
     * @author baodang96
     */
    @Query("SELECT COUNT(c) > 0 FROM AttendanceScoreConfig c WHERE c.course.id = :classGroupId")
    boolean existsByClassGroupId(@Param("classGroupId") Long classGroupId);
}
