package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.LocalTime;

/**
 * Bảng khung giờ các tiết học chuẩn (từ Tiết 1 đến Tiết 16) theo quy định của trường.
 * - Sáng: Tiết 1..6 (06:30 - 11:40)
 * - Chiều: Tiết 7..12 (12:30 - 17:40)
 * - Tối: Tiết 13..16 (18:00 - 21:30)
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "study_periods")
public class StudyPeriod {

    // Số thứ tự của tiết học đóng vai trò là khóa chính định danh (từ tiết 1 đến tiết 16)
    @Id
    @Column(name = "period_number", nullable = false)
    private Integer periodNumber;

    // Ca học trong ngày mà tiết học này trực thuộc (giá trị chuẩn: SANG, CHIEU hoặc TOI)
    @Column(name = "shift", nullable = false, length = 20)
    private String shift; // SANG, CHIEU, TOI

    // Mốc thời gian bắt đầu của tiết học trong ngày (kiểu giờ-phút LocalTime)
    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    // Mốc thời gian kết thúc của tiết học trong ngày (kiểu giờ-phút LocalTime)
    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế ánh xạ thực thể của JPA/Hibernate.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public StudyPeriod() {}

    /**
     * Hàm khởi tạo đầy đủ thông tin một tiết học chuẩn bao gồm số thứ tự tiết, ca học, giờ bắt đầu và giờ kết thúc.
     * Nhận vào các tham số periodNumber, shift, startTime, endTime và gán trực tiếp vào các thuộc tính tương ứng.
     * Tác giả: baodang96
     *
     * @param periodNumber số thứ tự của tiết học
     * @param shift ca học trong ngày (SANG, CHIEU, TOI)
     * @param startTime thời gian bắt đầu tiết học
     * @param endTime thời gian kết thúc tiết học
     * @author baodang96
     */
    public StudyPeriod(Integer periodNumber, String shift, LocalTime startTime, LocalTime endTime) {
        this.periodNumber = periodNumber;
        this.shift = shift;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    /**
     * Phương thức lấy số thứ tự của tiết học.
     * Trả về giá trị số nguyên lưu trong thuộc tính periodNumber.
     * Tác giả: baodang96
     *
     * @return số thứ tự của tiết học
     * @author baodang96
     */
    public Integer getPeriodNumber() { return periodNumber; }

    /**
     * Phương thức thiết lập số thứ tự cho tiết học.
     * Nhận giá trị số nguyên periodNumber đầu vào và gán vào thuộc tính periodNumber của thực thể.
     * Tác giả: baodang96
     *
     * @param periodNumber số thứ tự tiết học cần gán
     * @author baodang96
     */
    public void setPeriodNumber(Integer periodNumber) { this.periodNumber = periodNumber; }

    /**
     * Phương thức lấy thông tin ca học trong ngày của tiết học.
     * Trả về chuỗi ca học (SANG, CHIEU hoặc TOI) đang lưu trong thuộc tính shift.
     * Tác giả: baodang96
     *
     * @return chuỗi mã ca học
     * @author baodang96
     */
    public String getShift() { return shift; }

    /**
     * Phương thức cập nhật ca học trong ngày cho tiết học.
     * Nhận chuỗi shift đầu vào và gán cho thuộc tính shift của đối tượng.
     * Tác giả: baodang96
     *
     * @param shift chuỗi mã ca học cần cập nhật
     * @author baodang96
     */
    public void setShift(String shift) { this.shift = shift; }

    /**
     * Phương thức lấy mốc thời gian bắt đầu của tiết học.
     * Trả về đối tượng LocalTime biểu diễn giờ bắt đầu tiết học.
     * Tác giả: baodang96
     *
     * @return giờ bắt đầu tiết học
     * @author baodang96
     */
    public LocalTime getStartTime() { return startTime; }

    /**
     * Phương thức cập nhật mốc thời gian bắt đầu cho tiết học.
     * Nhận đối tượng LocalTime đầu vào và gán vào thuộc tính startTime của thực thể.
     * Tác giả: baodang96
     *
     * @param startTime giờ bắt đầu tiết học cần thiết lập
     * @author baodang96
     */
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }

    /**
     * Phương thức lấy mốc thời gian kết thúc của tiết học.
     * Trả về đối tượng LocalTime biểu diễn giờ kết thúc tiết học.
     * Tác giả: baodang96
     *
     * @return giờ kết thúc tiết học
     * @author baodang96
     */
    public LocalTime getEndTime() { return endTime; }

    /**
     * Phương thức cập nhật mốc thời gian kết thúc cho tiết học.
     * Nhận đối tượng LocalTime đầu vào và gán cho thuộc tính endTime của đối tượng.
     * Tác giả: baodang96
     *
     * @param endTime giờ kết thúc tiết học cần thiết lập
     * @author baodang96
     */
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
}
