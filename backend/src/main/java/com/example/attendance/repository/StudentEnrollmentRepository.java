package com.example.attendance.repository;

import com.example.attendance.entity.StudentEnrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể StudentEnrollment (đăng ký học phần của sinh viên vào lớp học phần).
 * Cung cấp các thao tác tra cứu danh sách sinh viên của lớp, danh sách môn đã đăng ký của sinh viên, kiểm tra và hủy đăng ký.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface StudentEnrollmentRepository extends JpaRepository<StudentEnrollment, Long> {

    /**
     * Truy vấn danh sách toàn bộ các bản ghi đăng ký sinh viên thuộc một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), lọc dữ liệu theo trường course.id trong CSDL
     * và trả về danh sách StudentEnrollment của tất cả sinh viên trong lớp đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách các bản ghi đăng ký học phần thuộc lớp học phần đó
     * @author baodang96
     */
    List<StudentEnrollment> findByCourseId(Long courseId);

    /**
     * Đếm tổng sĩ số sinh viên đã đăng ký vào một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), thực hiện truy vấn COUNT theo trường course.id
     * và trả về số lượng sinh viên đăng ký kiểu long.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần đếm sĩ số
     * @return Tổng số sinh viên đang đăng ký trong lớp học phần
     * @author baodang96
     */
    long countByCourseId(Long courseId);

    /**
     * Truy vấn danh sách tất cả các bản ghi đăng ký lớp học phần của một sinh viên cụ thể.
     * Nhận vào mã sinh viên (studentId), lọc các bản ghi trong CSDL theo trường student.id
     * và trả về danh sách StudentEnrollment thể hiện các môn mà sinh viên đó theo học.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @return Danh sách các bản ghi đăng ký học phần của sinh viên
     * @author baodang96
     */
    List<StudentEnrollment> findByStudentId(Long studentId);

    /**
     * Tìm kiếm bản ghi đăng ký cụ thể của một sinh viên trong một lớp học phần nhất định.
     * Nhận vào mã lớp học phần (courseId) và mã sinh viên (studentId), truy vấn khớp đồng thời cả hai trường
     * và trả về Optional chứa StudentEnrollment nếu sinh viên có tên trong danh sách lớp.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @param studentId Mã định danh của sinh viên
     * @return Đối tượng Optional chứa bản ghi đăng ký nếu tồn tại
     * @author baodang96
     */
    Optional<StudentEnrollment> findByCourseIdAndStudentId(Long courseId, Long studentId);

    /**
     * Kiểm tra xem một sinh viên đã được đăng ký vào một lớp học phần cụ thể hay chưa.
     * Nhận vào mã lớp học phần (courseId) và mã sinh viên (studentId), kiểm tra sự tồn tại bản ghi khớp cả hai khóa
     * và trả về true nếu sinh viên thuộc lớp học phần đó, ngược lại false.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @param studentId Mã định danh của sinh viên cần kiểm tra
     * @return Giá trị boolean xác nhận sinh viên có nằm trong lớp học phần hay không
     * @author baodang96
     */
    boolean existsByCourseIdAndStudentId(Long courseId, Long studentId);

    /**
     * Hủy đăng ký (xóa sinh viên khỏi danh sách lớp học phần) dựa trên mã lớp học phần và mã sinh viên.
     * Nhận vào mã lớp học phần (courseId) và mã sinh viên (studentId), thực hiện xóa bản ghi khớp cả hai trường khỏi CSDL.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @param studentId Mã định danh của sinh viên cần xóa khỏi lớp
     * @author baodang96
     */
    void deleteByCourseIdAndStudentId(Long courseId, Long studentId);

    // Aliases for backward compatibility
    /**
     * Phương thức bí danh tương thích ngược để lấy danh sách đăng ký của lớp học phần theo tên tham số cũ classGroupId.
     * Nhận vào classGroupId, thực thi truy vấn JPQL lọc StudentEnrollment theo e.course.id
     * và trả về danh sách các bản ghi đăng ký tương ứng.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích ngược)
     * @return Danh sách sinh viên đăng ký trong lớp học phần
     * @author baodang96
     */
    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId")
    List<StudentEnrollment> findByClassGroupId(@Param("classGroupId") Long classGroupId);

    /**
     * Phương thức bí danh tương thích ngược để tìm bản ghi đăng ký của một sinh viên trong lớp học phần theo classGroupId.
     * Nhận vào classGroupId và studentId, thực thi câu lệnh JPQL đối chiếu e.course.id và e.student.id,
     * trả về Optional chứa StudentEnrollment nếu tìm thấy.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích ngược)
     * @param studentId Mã định danh của sinh viên
     * @return Đối tượng Optional chứa bản ghi đăng ký tương ứng
     * @author baodang96
     */
    @Query("SELECT e FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    Optional<StudentEnrollment> findByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);

    /**
     * Phương thức bí danh tương thích ngược để kiểm tra sinh viên có thuộc lớp học phần hay không thông qua tham số classGroupId.
     * Nhận vào classGroupId và studentId, thực thi truy vấn JPQL kiểm tra COUNT lớn hơn 0 trên e.course.id và e.student.id,
     * trả về kết quả boolean.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích ngược)
     * @param studentId Mã định danh của sinh viên
     * @return Giá trị true nếu sinh viên đã đăng ký trong lớp, ngược lại false
     * @author baodang96
     */
    @Query("SELECT COUNT(e) > 0 FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    boolean existsByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);

    /**
     * Phương thức bí danh tương thích ngược để xóa bản ghi đăng ký của sinh viên khỏi lớp học phần theo tham số classGroupId.
     * Nhận vào classGroupId và studentId, thực thi câu lệnh JPQL DELETE (@Modifying) xóa bản ghi khớp e.course.id và e.student.id.
     * Tác giả: baodang96
     * @param classGroupId Mã định danh lớp học phần (bí danh tương thích ngược)
     * @param studentId Mã định danh của sinh viên cần xóa đăng ký
     * @author baodang96
     */
    @Modifying
    @Query("DELETE FROM StudentEnrollment e WHERE e.course.id = :classGroupId AND e.student.id = :studentId")
    void deleteByClassGroupIdAndStudentId(@Param("classGroupId") Long classGroupId, @Param("studentId") Long studentId);

    @Query("SELECT e FROM StudentEnrollment e JOIN FETCH e.course c LEFT JOIN FETCH c.subject WHERE e.student.id IN :studentIds AND (c.status IS NULL OR c.status = true)")
    List<StudentEnrollment> findActiveByStudentIdIn(@Param("studentIds") Collection<Long> studentIds);
}
