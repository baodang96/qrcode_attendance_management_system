package com.example.attendance.repository;

import com.example.attendance.entity.AttendanceRecord;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Repository quản lý truy vấn dữ liệu cho thực thể AttendanceRecord (bản ghi lịch sử quét mã QR điểm danh của sinh viên).
 * Cung cấp các phương thức tra cứu theo buổi học, sinh viên, thiết bị và thống kê số lượt điểm danh hợp lệ.
 * Tác giả: baodang96
 * @author baodang96
 */
@Repository
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {

    /**
     * Truy vấn toàn bộ danh sách bản ghi điểm danh thuộc một phiên điểm danh (buổi học) cụ thể.
     * Nhận vào mã phiên điểm danh (sessionId), tìm các bản ghi khớp session.id trong CSDL
     * và trả về danh sách AttendanceRecord tương ứng.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @return Danh sách bản ghi điểm danh trong phiên đó
     * @author baodang96
     */
    List<AttendanceRecord> findBySessionId(Long sessionId);

    /**
     * Truy vấn danh sách bản ghi điểm danh của một phiên học và sắp xếp theo thời gian quét mã giảm dần.
     * Nhận vào mã phiên điểm danh (sessionId), truy vấn CSDL theo session.id, sắp xếp scannedAt mới nhất lên đầu
     * và trả về danh sách AttendanceRecord.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @return Danh sách bản ghi điểm danh sắp xếp giảm dần theo thời điểm quét QR
     * @author baodang96
     */
    List<AttendanceRecord> findBySessionIdOrderByScannedAtDesc(Long sessionId);

    /**
     * Tìm kiếm bản ghi điểm danh của một sinh viên cụ thể trong một phiên điểm danh nhất định.
     * Nhận vào mã phiên (sessionId) và mã sinh viên (studentId), kiểm tra sự khớp nối đồng thời cả hai điều kiện
     * và trả về Optional chứa AttendanceRecord nếu sinh viên đã điểm danh trong phiên đó.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @param studentId Mã định danh của sinh viên
     * @return Đối tượng Optional chứa bản ghi điểm danh nếu tìm thấy, ngược lại rỗng
     * @author baodang96
     */
    Optional<AttendanceRecord> findBySessionIdAndStudentId(Long sessionId, Long studentId);

    /**
     * Kiểm tra xem một sinh viên đã thực hiện điểm danh trong phiên học chỉ định hay chưa.
     * Nhận vào mã phiên (sessionId) và mã sinh viên (studentId), thực hiện truy vấn kiểm tra sự tồn tại trong CSDL
     * và trả về true nếu đã có bản ghi, false nếu chưa có.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @param studentId Mã định danh của sinh viên
     * @return Giá trị boolean cho biết bản ghi điểm danh đã tồn tại hay chưa
     * @author baodang96
     */
    boolean existsBySessionIdAndStudentId(Long sessionId, Long studentId);

    /**
     * Tìm bản ghi điểm danh đầu tiên trong một phiên học được thực hiện bởi một mã thiết bị cụ thể (chống điểm danh hộ trên cùng thiết bị).
     * Nhận vào mã phiên (sessionId) và định danh thiết bị (deviceId), truy vấn bản ghi đầu tiên khớp cả hai trường
     * và trả về Optional chứa AttendanceRecord nếu phát hiện thiết bị đã từng quét trong phiên này.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh
     * @param deviceId Chuỗi mã định danh thiết bị của người dùng
     * @return Đối tượng Optional chứa bản ghi đầu tiên khớp thiết bị trong phiên học
     * @author baodang96
     */
    Optional<AttendanceRecord> findFirstBySessionIdAndDeviceId(Long sessionId, String deviceId);

    /**
     * Truy vấn toàn bộ lịch sử các bản ghi điểm danh của một sinh viên trên tất cả các môn học.
     * Nhận vào mã sinh viên (studentId), lọc các bản ghi theo trường student.id trong CSDL
     * và trả về danh sách AttendanceRecord của sinh viên đó.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @return Danh sách toàn bộ bản ghi điểm danh của sinh viên
     * @author baodang96
     */
    List<AttendanceRecord> findByStudentId(Long studentId);

    /**
     * Truy vấn toàn bộ lịch sử điểm danh của một sinh viên và sắp xếp theo thời gian quét mã từ mới nhất đến cũ nhất.
     * Nhận vào mã sinh viên (studentId), lọc theo student.id, sắp xếp giảm dần theo trường scannedAt
     * và trả về danh sách AttendanceRecord để hiển thị lịch sử gần đây.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên
     * @return Danh sách bản ghi điểm danh của sinh viên sắp xếp giảm dần theo thời gian quét
     * @author baodang96
     */
    List<AttendanceRecord> findByStudentIdOrderByScannedAtDesc(Long studentId);

    /**
     * Đếm tổng số sinh viên đã điểm danh hợp lệ (trạng thái VERIFIED hoặc LATE) trong một phiên điểm danh cụ thể.
     * Nhận vào mã phiên (sessionId), thực thi truy vấn JPQL COUNT lọc theo session.id và trạng thái xác thực hợp lệ,
     * trả về số lượng bản ghi đếm được kiểu long.
     * Tác giả: baodang96
     * @param sessionId Mã định danh của phiên điểm danh cần thống kê
     * @return Số lượng lượt điểm danh hợp lệ hoặc đi trễ trong phiên học
     * @author baodang96
     */
    @Query("SELECT COUNT(a) FROM AttendanceRecord a WHERE a.session.id = :sessionId AND (a.verificationStatus = 'VERIFIED' OR a.verificationStatus = 'LATE')")
    long countVerifiedBySessionId(@Param("sessionId") Long sessionId);

    /**
     * Đếm tổng số buổi học mà một sinh viên được ghi nhận có mặt hợp lệ (VERIFIED, EXCUSED hoặc LATE) trong một lớp học phần.
     * Nhận vào mã sinh viên (studentId) và mã lớp học phần (classGroupId ánh xạ tới session.course.id),
     * thực thi truy vấn JPQL COUNT kiểm tra điều kiện sinh viên, lớp học phần và trạng thái hợp lệ, trả về tổng số buổi.
     * Tác giả: baodang96
     * @param studentId Mã định danh của sinh viên cần đếm số buổi có mặt
     * @param classGroupId Mã định danh của lớp học phần (course.id)
     * @return Tổng số buổi điểm danh được tính hợp lệ của sinh viên trong lớp học phần đó
     * @author baodang96
     */
    @Query("SELECT COUNT(a) FROM AttendanceRecord a WHERE a.student.id = :studentId AND a.session.course.id = :classGroupId AND (a.verificationStatus = 'VERIFIED' OR a.verificationStatus = 'EXCUSED' OR a.verificationStatus = 'LATE')")
    long countVerifiedByStudentIdAndClassGroupId(@Param("studentId") Long studentId, @Param("classGroupId") Long classGroupId);

    /**
     * Truy vấn danh sách bản ghi điểm danh của một sinh viên trong một lớp học phần cụ thể.
     */
    @Query("SELECT a FROM AttendanceRecord a WHERE a.student.id = :studentId AND a.session.course.id = :courseId")
    List<AttendanceRecord> findByStudentIdAndCourseId(@Param("studentId") Long studentId, @Param("courseId") Long courseId);

    /**
     * Truy vấn toàn bộ bản ghi điểm danh của một tập các phiên học (phục vụ trích xuất đặc trưng AI theo lớp).
     */
    @Query("SELECT a FROM AttendanceRecord a WHERE a.session.id IN :sessionIds")
    List<AttendanceRecord> findBySessionIdIn(@Param("sessionIds") java.util.Collection<Long> sessionIds);

    /**
     * Đếm số sinh viên khác nhau đã dùng chung một mã thiết bị kể từ mốc thời gian cho trước.
     */
    @Query("SELECT COUNT(DISTINCT a.student.id) FROM AttendanceRecord a WHERE a.deviceId = :deviceId AND a.scannedAt >= :since")
    long countDistinctStudentsByDeviceIdSince(@Param("deviceId") String deviceId, @Param("since") java.time.Instant since);

    /**
     * Đếm số thiết bị khác nhau một sinh viên đã dùng kể từ mốc thời gian cho trước.
     */
    @Query("SELECT COUNT(DISTINCT a.deviceId) FROM AttendanceRecord a WHERE a.student.id = :studentId AND a.deviceId IS NOT NULL AND a.scannedAt >= :since")
    long countDistinctDevicesByStudentIdSince(@Param("studentId") Long studentId, @Param("since") java.time.Instant since);
}
