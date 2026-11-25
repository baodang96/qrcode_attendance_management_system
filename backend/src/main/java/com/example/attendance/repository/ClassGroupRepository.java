package com.example.attendance.repository;

import com.example.attendance.entity.ClassGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể ClassGroup (lớp sinh hoạt / lớp danh nghĩa của sinh viên).
 * Hỗ trợ tìm kiếm lớp theo tên, kiểm tra trùng tên và lọc danh sách lớp theo khoa quản lý.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface ClassGroupRepository extends JpaRepository<ClassGroup, Long> {

    /**
     * Tìm kiếm thông tin một lớp danh nghĩa dựa trên tên lớp chính xác.
     * Nhận vào chuỗi tên lớp (name), truy vấn CSDL theo cột name
     * và trả về Optional chứa đối tượng ClassGroup nếu tồn tại.
     * Tác giả: baodang96
     * @param name Tên của lớp danh nghĩa cần tìm
     * @return Đối tượng Optional chứa ClassGroup khớp tên hoặc rỗng nếu không có
     * @author baodang96
     */
    Optional<ClassGroup> findByName(String name);

    /**
     * Kiểm tra xem tên lớp danh nghĩa đã tồn tại trong hệ thống hay chưa (phục vụ kiểm tra trùng lặp khi thêm mới).
     * Nhận vào tên lớp (name), thực hiện truy vấn kiểm tra tồn tại trong bảng class_groups
     * và trả về true nếu tên lớp đã được sử dụng, ngược lại false.
     * Tác giả: baodang96
     * @param name Tên lớp danh nghĩa cần kiểm tra
     * @return Giá trị boolean cho biết tên lớp đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsByName(String name);

    /**
     * Truy vấn danh sách tất cả các lớp danh nghĩa trực thuộc một khoa cụ thể.
     * Nhận vào mã khoa (departmentId), lọc các bản ghi trong CSDL theo trường department.id
     * và trả về danh sách các đối tượng ClassGroup thuộc khoa đó.
     * Tác giả: baodang96
     * @param departmentId Mã định danh của khoa quản lý
     * @return Danh sách các lớp danh nghĩa trực thuộc khoa
     * @author baodang96
     */
    List<ClassGroup> findByDepartmentId(Long departmentId);
}
