package com.example.attendance.repository;

import com.example.attendance.entity.StudyPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể StudyPeriod (khung giờ quy định cho từng tiết học trong ngày).
 * Sử dụng kiểu khóa chính Integer tương ứng với số thứ tự tiết học và hỗ trợ lấy danh sách tiết học theo thứ tự tăng dần.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface StudyPeriodRepository extends JpaRepository<StudyPeriod, Integer> {

    /**
     * Truy vấn toàn bộ danh sách cấu hình các tiết học trong ngày và sắp xếp tăng dần theo số thứ tự tiết.
     * Không nhận tham số đầu vào, lấy tất cả bản ghi từ bảng study_periods sắp xếp theo trường periodNumber từ tiết 1 trở đi
     * và trả về danh sách các đối tượng StudyPeriod.
     * Tác giả: baodang96
     * @return Danh sách tất cả tiết học sắp xếp tăng dần theo số thứ tự tiết (periodNumber)
     * @author baodang96
     */
    List<StudyPeriod> findAllByOrderByPeriodNumberAsc();
}
