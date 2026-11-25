package com.example.attendance.repository;

import com.example.attendance.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Subject (danh mục môn học / học phần gốc trong chương trình đào tạo).
 * Hỗ trợ tìm kiếm môn học theo mã môn, tên môn, lọc theo khoa quản lý và kiểm tra trùng mã môn học.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface SubjectRepository extends JpaRepository<Subject, Long> {

    /**
     * Tìm kiếm thông tin một môn học dựa trên mã môn học duy nhất.
     * Nhận vào chuỗi mã môn học (code), truy vấn bảng subjects theo cột code
     * và trả về Optional chứa đối tượng Subject nếu tìm thấy.
     * Tác giả: baodang96
     * @param code Mã định danh của môn học cần tra cứu
     * @return Đối tượng Optional chứa thông tin môn học tương ứng hoặc rỗng
     * @author baodang96
     */
    Optional<Subject> findByCode(String code);

    /**
     * Tìm kiếm thông tin một môn học dựa trên tên môn học chính xác.
     * Nhận vào chuỗi tên môn học (name), truy vấn CSDL theo cột name
     * và trả về Optional chứa đối tượng Subject nếu tồn tại.
     * Tác giả: baodang96
     * @param name Tên của môn học cần tìm kiếm
     * @return Đối tượng Optional chứa thông tin môn học khớp tên hoặc rỗng
     * @author baodang96
     */
    Optional<Subject> findByName(String name);

    /**
     * Truy vấn danh sách tất cả các môn học trực thuộc sự quản lý chuyên môn của một khoa cụ thể.
     * Nhận vào mã khoa (departmentId), lọc các bản ghi trong bảng subjects theo trường department.id
     * và trả về danh sách các đối tượng Subject thuộc khoa đó.
     * Tác giả: baodang96
     * @param departmentId Mã định danh của khoa quản lý môn học
     * @return Danh sách các môn học thuộc khoa chỉ định
     * @author baodang96
     */
    List<Subject> findByDepartmentId(Long departmentId);

    /**
     * Kiểm tra xem mã môn học đã tồn tại trong CSDL hay chưa (dùng để ngăn tạo trùng mã môn học).
     * Nhận vào chuỗi mã môn học (code), thực hiện kiểm tra tồn tại trên cột code
     * và trả về true nếu mã môn đã có trong hệ thống, ngược lại trả về false.
     * Tác giả: baodang96
     * @param code Mã môn học cần kiểm tra
     * @return Giá trị boolean xác nhận mã môn học đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByCode(String code);
}
