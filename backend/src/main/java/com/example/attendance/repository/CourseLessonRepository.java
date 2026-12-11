package com.example.attendance.repository;

import com.example.attendance.entity.CourseLesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể CourseLesson (buổi học theo lịch trình thời khóa biểu của lớp học phần).
 * Cung cấp các truy vấn lấy lịch học theo thứ tự buổi, theo ngày, khoảng thời gian, đếm và xóa lịch học của học phần.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface CourseLessonRepository extends JpaRepository<CourseLesson, Long> {

    /**
     * Truy vấn danh sách các buổi học của một lớp học phần, sắp xếp tăng dần theo số thứ tự buổi học.
     * Nhận vào mã lớp học phần (courseId), lọc theo course.id, sắp xếp tăng dần theo trường lessonOrder
     * và trả về danh sách CourseLesson theo đúng tiến độ chương trình học.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách buổi học sắp xếp tăng dần theo thứ tự buổi (lessonOrder)
     * @author baodang96
     */
    List<CourseLesson> findByCourseIdOrderByLessonOrderAsc(Long courseId);

    /**
     * Truy vấn danh sách các buổi học của một lớp học phần, sắp xếp tăng dần theo ngày học và tiết bắt đầu.
     * Nhận vào mã lớp học phần (courseId), lọc theo course.id, sắp xếp ưu tiên theo lessonDate tăng dần rồi đến startPeriod tăng dần
     * và trả về danh sách CourseLesson theo trình tự thời gian thực tế.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @return Danh sách buổi học sắp xếp theo ngày học và tiết bắt đầu tăng dần
     * @author baodang96
     */
    List<CourseLesson> findByCourseIdOrderByLessonDateAscStartPeriodAsc(Long courseId);

    /**
     * Truy vấn các buổi học của một lớp học phần diễn ra vào một ngày cụ thể, sắp xếp tăng dần theo tiết bắt đầu.
     * Nhận vào mã lớp học phần (courseId) và ngày học (lessonDate), lọc khớp cả hai điều kiện trong CSDL,
     * sắp xếp theo startPeriod tăng dần và trả về danh sách CourseLesson trong ngày hôm đó.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần
     * @param lessonDate Ngày diễn ra buổi học cần tra cứu
     * @return Danh sách các buổi học của lớp học phần trong ngày chỉ định
     * @author baodang96
     */
    List<CourseLesson> findByCourseIdAndLessonDateOrderByStartPeriodAsc(Long courseId, LocalDate lessonDate);

    /**
     * Truy vấn toàn bộ lịch học của một danh sách nhiều lớp học phần, sắp xếp theo ngày học và tiết bắt đầu tăng dần.
     * Nhận vào tập hợp mã lớp học phần (courseIds), sử dụng mệnh đề IN để lọc các buổi học thuộc các lớp này,
     * sắp xếp theo lessonDate và startPeriod tăng dần rồi trả về danh sách kết quả (phục vụ xem thời khóa biểu tổng hợp).
     * Tác giả: baodang96
     * @param courseIds Tập hợp mã định danh của các lớp học phần cần lấy lịch
     * @return Danh sách buổi học của các lớp học phần sắp xếp theo trình tự thời gian
     * @author baodang96
     */
    List<CourseLesson> findByCourseIdInOrderByLessonDateAscStartPeriodAsc(Collection<Long> courseIds);

    /**
     * Truy vấn lịch học của nhiều lớp học phần nằm trong một khoảng ngày xác định (ví dụ lịch học theo tuần hoặc theo tháng).
     * Nhận vào tập hợp mã lớp học phần (courseIds), ngày bắt đầu (startDate) và ngày kết thúc (endDate),
     * lọc bằng mệnh đề IN kết hợp BETWEEN trên cột lesson_date, sắp xếp theo ngày và tiết bắt đầu tăng dần rồi trả về danh sách.
     * Tác giả: baodang96
     * @param courseIds Tập hợp mã định danh các lớp học phần
     * @param startDate Ngày bắt đầu của khoảng thời gian tra cứu (bao gồm cả ngày này)
     * @param endDate Ngày kết thúc của khoảng thời gian tra cứu (bao gồm cả ngày này)
     * @return Danh sách các buổi học diễn ra trong khoảng thời gian đã chọn
     * @author baodang96
     */
    List<CourseLesson> findByCourseIdInAndLessonDateBetweenOrderByLessonDateAscStartPeriodAsc(Collection<Long> courseIds, LocalDate startDate, LocalDate endDate);

    /**
     * Đếm tổng số buổi học theo lịch trình đã được khởi tạo cho một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), thực hiện câu lệnh COUNT trên bảng course_lessons theo course.id
     * và trả về tổng số buổi học kiểu long.
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần đếm số buổi
     * @return Tổng số buổi học thuộc lớp học phần đó
     * @author baodang96
     */
    long countByCourseId(Long courseId);

    /**
     * Xóa toàn bộ các buổi học theo lịch trình của một lớp học phần cụ thể.
     * Nhận vào mã lớp học phần (courseId), xóa tất cả bản ghi có course.id tương ứng trong CSDL
     * (thường dùng khi tạo lại thời khóa biểu hoặc xóa lớp học phần).
     * Tác giả: baodang96
     * @param courseId Mã định danh của lớp học phần cần xóa lịch học
     * @author baodang96
     */
    void deleteByCourseId(Long courseId);

    @Query("SELECT l FROM CourseLesson l JOIN FETCH l.course c LEFT JOIN FETCH c.subject WHERE c.lecturer.id = :lecturerId AND l.lessonDate = :lessonDate AND (c.status IS NULL OR c.status = true)")
    List<CourseLesson> findActiveByLecturerIdAndLessonDate(@Param("lecturerId") Long lecturerId, @Param("lessonDate") LocalDate lessonDate);

    @Query("SELECT l FROM CourseLesson l JOIN FETCH l.course c LEFT JOIN FETCH c.subject WHERE c.lecturer.id IN :lecturerIds AND l.lessonDate IN :lessonDates AND (c.status IS NULL OR c.status = true)")
    List<CourseLesson> findActiveByLecturerIdInAndLessonDateIn(@Param("lecturerIds") Collection<Long> lecturerIds, @Param("lessonDates") Collection<LocalDate> lessonDates);

    @Query("SELECT l FROM CourseLesson l JOIN FETCH l.course c LEFT JOIN FETCH c.subject WHERE c.id IN :courseIds AND l.lessonDate IN :lessonDates")
    List<CourseLesson> findByCourseIdInAndLessonDateIn(@Param("courseIds") Collection<Long> courseIds, @Param("lessonDates") Collection<LocalDate> lessonDates);
}
