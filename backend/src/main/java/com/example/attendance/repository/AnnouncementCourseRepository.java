package com.example.attendance.repository;

import com.example.attendance.entity.AnnouncementCourse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Repository quản lý truy vấn dữ liệu cho bảng trung gian AnnouncementCourse (liên kết giữa thông báo và lớp học phần).
 * Kế thừa JpaRepository để sử dụng các thao tác CRUD cơ bản và các truy vấn phát sinh theo tên phương thức.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface AnnouncementCourseRepository extends JpaRepository<AnnouncementCourse, Long> {

    /**
     * Truy vấn danh sách các bản ghi liên kết lớp học phần của một thông báo cụ thể.
     * Nhận vào mã định danh thông báo (announcementId), thực hiện truy vấn bảng announcement_courses theo cột announcement_id
     * và trả về danh sách các đối tượng AnnouncementCourse tương ứng.
     * Tác giả: baodang96
     * @param announcementId Mã định danh của thông báo cần tra cứu
     * @return Danh sách các liên kết AnnouncementCourse thuộc thông báo đó
     * @author baodang96
     */
    List<AnnouncementCourse> findByAnnouncementId(Long announcementId);

    /**
     * Truy vấn danh sách các bản ghi liên kết thông báo thuộc về một lớp học phần cụ thể.
     * Nhận vào mã định danh lớp học phần (courseId), lọc dữ liệu trong DB theo trường course.id
     * và trả về danh sách tất cả liên kết AnnouncementCourse của lớp học phần đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần tra cứu
     * @return Danh sách các liên kết AnnouncementCourse gắn với lớp học phần
     * @author baodang96
     */
    List<AnnouncementCourse> findByCourseId(Long courseId);

    /**
     * Truy vấn danh sách các bản ghi liên kết thông báo thuộc một tập hợp nhiều lớp học phần.
     * Nhận vào danh sách mã lớp học phần (courseIds), sử dụng mệnh đề IN trong SQL để tìm toàn bộ bản ghi khớp
     * và trả về danh sách các đối tượng AnnouncementCourse tìm được.
     * Tác giả: baodang96
     * @param courseIds Danh sách các mã định danh lớp học phần cần lọc
     * @return Danh sách các liên kết AnnouncementCourse thuộc các lớp học phần đã cho
     * @author baodang96
     */
    List<AnnouncementCourse> findByCourseIdIn(List<Long> courseIds);
}
