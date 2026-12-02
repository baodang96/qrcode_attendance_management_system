package com.example.attendance.repository;

import com.example.attendance.entity.Semester;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể Semester (học kỳ đào tạo trong năm học).
 * Hỗ trợ tra cứu học kỳ theo tên và lấy danh sách toàn bộ học kỳ theo thứ tự mã định danh tăng dần.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface SemesterRepository extends JpaRepository<Semester, Long> {

    /**
     * Tìm kiếm thông tin một học kỳ dựa trên tên học kỳ chính xác (ví dụ HK1 2025-2026).
     * Nhận vào chuỗi tên học kỳ (name), truy vấn bảng semesters theo cột name
     * và trả về Optional chứa đối tượng Semester nếu tồn tại.
     * Tác giả: baodang96
     * @param name Tên của học kỳ cần tìm kiếm
     * @return Đối tượng Optional chứa thông tin học kỳ khớp tên hoặc rỗng
     * @author baodang96
     */
    Optional<Semester> findByName(String name);

    /**
     * Truy vấn danh sách tất cả các học kỳ trong hệ thống và sắp xếp tăng dần theo mã định danh (id).
     * Không nhận tham số đầu vào, lấy toàn bộ bản ghi từ bảng semesters theo thứ tự id từ nhỏ đến lớn
     * và trả về danh sách các đối tượng Semester.
     * Tác giả: baodang96
     * @return Danh sách toàn bộ học kỳ sắp xếp tăng dần theo ID
     * @author baodang96
     */
    List<Semester> findAllByOrderByIdAsc();
}
