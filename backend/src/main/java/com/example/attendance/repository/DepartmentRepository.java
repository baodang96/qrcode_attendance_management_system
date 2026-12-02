package com.example.attendance.repository;

import com.example.attendance.entity.Department;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Department (khoa / đơn vị đào tạo trong trường).
 * Cung cấp các phương thức tìm kiếm khoa theo mã khoa, tên khoa và kiểm tra trùng mã khoa.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface DepartmentRepository extends JpaRepository<Department, Long> {

    /**
     * Tìm kiếm thông tin một khoa dựa trên mã khoa duy nhất.
     * Nhận vào chuỗi mã khoa (code), truy vấn bảng departments theo cột code
     * và trả về Optional chứa đối tượng Department nếu tìm thấy.
     * Tác giả: baodang96
     * @param code Mã định danh viết tắt của khoa (ví dụ FIT)
     * @return Đối tượng Optional chứa thông tin khoa tương ứng hoặc rỗng
     * @author baodang96
     */
    Optional<Department> findByCode(String code);

    /**
     * Tìm kiếm thông tin một khoa dựa trên tên đầy đủ của khoa.
     * Nhận vào chuỗi tên khoa (name), truy vấn CSDL khớp chính xác với cột name
     * và trả về Optional chứa đối tượng Department nếu tồn tại.
     * Tác giả: baodang96
     * @param name Tên đầy đủ của khoa cần tra cứu
     * @return Đối tượng Optional chứa thông tin khoa khớp tên hoặc rỗng
     * @author baodang96
     */
    Optional<Department> findByName(String name);

    /**
     * Kiểm tra xem mã khoa đã tồn tại trong CSDL hay chưa (dùng để kiểm tra hợp lệ khi tạo mới hoặc nhập dữ liệu).
     * Nhận vào chuỗi mã khoa (code), thực hiện kiểm tra tồn tại trên cột code
     * và trả về true nếu mã đã được sử dụng, ngược lại trả về false.
     * Tác giả: baodang96
     * @param code Mã khoa cần kiểm tra sự tồn tại
     * @return Giá trị boolean cho biết mã khoa đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByCode(String code);
}
