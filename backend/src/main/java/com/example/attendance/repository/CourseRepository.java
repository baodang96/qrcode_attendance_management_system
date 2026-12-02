package com.example.attendance.repository;

import com.example.attendance.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Course (lớp học phần mở trong từng học kỳ).
 * Hỗ trợ tìm kiếm lớp học phần theo giảng viên, học kỳ, môn học, mã học phần và kiểm tra trùng lặp.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface CourseRepository extends JpaRepository<Course, Long> {

    /**
     * Truy vấn danh sách các lớp học phần do một giảng viên cụ thể đảm nhiệm giảng dạy.
     * Nhận vào mã giảng viên (lecturerId), lọc các bản ghi trong bảng courses theo trường lecturer.id
     * và trả về danh sách các đối tượng Course tương ứng.
     * Tác giả: baodang96
     * @param lecturerId Mã định danh của giảng viên phụ trách
     * @return Danh sách các lớp học phần của giảng viên đó
     * @author baodang96
     */
    List<Course> findByLecturerId(Long lecturerId);

    /**
     * Truy vấn danh sách tất cả các lớp học phần được mở trong một học kỳ cụ thể.
     * Nhận vào mã học kỳ (semesterId), lọc dữ liệu theo trường semester.id
     * và trả về danh sách các đối tượng Course thuộc học kỳ đó.
     * Tác giả: baodang96
     * @param semesterId Mã định danh của học kỳ
     * @return Danh sách các lớp học phần thuộc học kỳ chỉ định
     * @author baodang96
     */
    List<Course> findBySemesterId(Long semesterId);

    /**
     * Truy vấn danh sách các lớp học phần được mở cho một môn học (Subject) cụ thể.
     * Nhận vào mã môn học (subjectId), lọc dữ liệu theo trường subject.id trong CSDL
     * và trả về danh sách các đối tượng Course của môn học đó.
     * Tác giả: baodang96
     * @param subjectId Mã định danh của môn học gốc
     * @return Danh sách các lớp học phần thuộc môn học đó
     * @author baodang96
     */
    List<Course> findBySubjectId(Long subjectId);

    /**
     * Đếm tổng số lớp học phần đang gắn với một môn học cụ thể (dùng để kiểm tra ràng buộc trước khi xóa môn học).
     * Nhận vào mã môn học (subjectId), thực hiện truy vấn COUNT theo trường subject.id
     * và trả về số lượng lớp học phần đếm được kiểu long.
     * Tác giả: baodang96
     * @param subjectId Mã định danh của môn học cần đếm số lớp học phần
     * @return Số lượng lớp học phần hiện có của môn học đó
     * @author baodang96
     */
    long countBySubjectId(Long subjectId);

    /**
     * Kiểm tra xem mã lớp học phần (code) đã tồn tại trong CSDL hay chưa.
     * Nhận vào chuỗi mã lớp học phần (code), kiểm tra sự tồn tại bản ghi có cột code trùng khớp
     * và trả về true nếu đã tồn tại, ngược lại trả về false.
     * Tác giả: baodang96
     * @param code Mã lớp học phần duy nhất cần kiểm tra
     * @return Giá trị boolean xác nhận mã lớp học phần đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByCode(String code);

    /**
     * Tìm kiếm một lớp học phần dựa trên tổ hợp học kỳ, môn học và tên nhóm lớp học phần.
     * Nhận vào mã học kỳ (semesterId), mã môn học (subjectId) và tên lớp học phần (name),
     * truy vấn khớp đồng thời cả ba điều kiện và trả về Optional chứa Course nếu tìm thấy.
     * Tác giả: baodang96
     * @param semesterId Mã định danh của học kỳ
     * @param subjectId Mã định danh của môn học
     * @param name Tên lớp học phần hoặc ký hiệu nhóm lớp
     * @return Đối tượng Optional chứa lớp học phần khớp tổ hợp điều kiện
     * @author baodang96
     */
    Optional<Course> findBySemesterIdAndSubjectIdAndName(Long semesterId, Long subjectId, String name);

    /**
     * Kiểm tra xem trong cùng một học kỳ và cùng một môn học đã có lớp học phần mang tên chỉ định hay chưa.
     * Nhận vào mã học kỳ (semesterId), mã môn học (subjectId) và tên lớp (name),
     * kiểm tra sự tồn tại tổ hợp ba trường trong CSDL và trả về true nếu bị trùng, ngược lại false.
     * Tác giả: baodang96
     * @param semesterId Mã định danh của học kỳ
     * @param subjectId Mã định danh của môn học
     * @param name Tên lớp học phần cần kiểm tra trùng lặp
     * @return Giá trị boolean cho biết lớp học phần cùng tên trong môn và kỳ đó đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsBySemesterIdAndSubjectIdAndName(Long semesterId, Long subjectId, String name);

    /**
     * Tìm kiếm thông tin lớp học phần theo tên lớp chính xác.
     * Nhận vào chuỗi tên lớp học phần (name), truy vấn CSDL theo cột name
     * và trả về Optional chứa đối tượng Course tương ứng nếu có.
     * Tác giả: baodang96
     * @param name Tên của lớp học phần cần tra cứu
     * @return Đối tượng Optional chứa lớp học phần tìm thấy hoặc rỗng
     * @author baodang96
     */
    Optional<Course> findByName(String name);
}
