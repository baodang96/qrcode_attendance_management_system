package com.example.attendance.dto;

import java.time.LocalDate;

/**
 * DTO chứa thông tin chi tiết một buổi học theo lịch của lớp học phần, kèm thông tin phiên điểm danh QR và trạng thái điểm danh cá nhân.
 * Tác giả: baodang96
 * @author baodang96
 */
public class CourseLessonDto {
    // Biến lưu mã định danh duy nhất (ID) của buổi học
    private Long id;
    // Biến lưu mã định danh (ID) của lớp học phần chứa buổi học này
    private Long courseId;
    // Biến lưu số thứ tự của buổi học trong kế hoạch giảng dạy của lớp học phần
    private Integer lessonOrder;
    // Biến lưu ngày diễn ra buổi học theo lịch (kiểu LocalDate)
    private LocalDate lessonDate;
    // Biến lưu tổng số tiết học của buổi học
    private Integer numPeriods;
    // Biến lưu tiết học bắt đầu của buổi học (ví dụ: tiết 1, tiết 7)
    private Integer startPeriod;
    // Biến lưu tiết học kết thúc của buổi học (ví dụ: tiết 3, tiết 9)
    private Integer endPeriod;
    // Biến lưu giờ bắt đầu buổi học theo định dạng chuỗi HH:mm
    private String startTime; // HH:mm
    // Biến lưu giờ kết thúc buổi học theo định dạng chuỗi HH:mm
    private String endTime;   // HH:mm
    // Biến lưu ca học trong ngày (SANG, CHIEU, TOI)
    private String shift;     // SANG, CHIEU, TOI
    // Biến lưu trạng thái diễn ra của buổi học (UPCOMING, IN_PROGRESS, COMPLETED, MISSED)
    private String status;    // UPCOMING, IN_PROGRESS, COMPLETED, MISSED
    // Biến cờ xác định thông tin buổi học này còn được phép chỉnh sửa lịch hay không
    private boolean editable;

    // Attached QR session info (if created)
    // Biến lưu mã định danh của phiên điểm danh QR gắn với buổi học (nếu đã được tạo)
    private String sessionId;
    // Biến lưu trạng thái hiện tại của phiên điểm danh QR gắn với buổi học (ví dụ: ACTIVE, CLOSED)
    private String sessionStatus;
    // Biến cờ cho biết giảng viên có thể mở lại phiên điểm danh QR cho buổi học này hay không
    private Boolean canReopen;
    // Biến cờ đánh dấu phiên điểm danh của buổi học này đã từng được mở lại trước đó hay chưa
    private Boolean hasReopened;
    // Biến lưu số lượng sinh viên đã điểm danh thành công trong buổi học này
    private Long attendanceCount;
    // Biến lưu tổng sĩ số sinh viên đăng ký theo học lớp học phần này
    private Long enrolledCount;

    // Enriched course & user schedule context
    // Biến lưu tên của lớp học phần để hiển thị trực tiếp trên thời khóa biểu/lịch học
    private String courseName;
    // Biến lưu mã lớp học phần
    private String courseCode;
    // Biến lưu tên môn học gốc của lớp học phần
    private String subjectName;
    // Biến lưu mã môn học gốc của lớp học phần
    private String subjectCode;
    // Biến lưu họ và tên giảng viên phụ trách giảng dạy lớp học phần
    private String lecturerName;
    // Biến lưu tên học kỳ diễn ra lớp học phần
    private String semesterName;
    // Biến cờ cho biết lớp học phần hiện có đang ở trạng thái hoạt động hay không
    private Boolean courseActive;
    // Biến cờ cho biết giảng viên hiện tại có được phép tạo mã QR điểm danh cho buổi học này hay không
    private Boolean canCreateQr;
    // Biến lưu trạng thái điểm danh của chính sinh viên đang xem buổi học (VERIFIED, LATE, EXCUSED, ABSENT, DUPLICATE, REJECTED, NONE)
    private String myAttendanceStatus; // VERIFIED, LATE, EXCUSED, ABSENT, DUPLICATE, REJECTED, NONE
    // Biến lưu chuỗi thời gian mà sinh viên hiện tại đã quét mã QR trong buổi học này
    private String myScannedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ tạo đối tượng CourseLessonDto và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public CourseLessonDto() {}

    /**
     * Phương thức lấy mã định danh của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị id kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh cho buổi học.
     * Hoạt động: Nhận tham số id kiểu Long và gán vào thuộc tính id của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy mã định danh lớp học phần của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị courseId kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getCourseId() { return courseId; }

    /**
     * Phương thức thiết lập mã định danh lớp học phần cho buổi học.
     * Hoạt động: Nhận tham số courseId kiểu Long và gán vào thuộc tính courseId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseId(Long courseId) { this.courseId = courseId; }

    /**
     * Phương thức lấy số thứ tự của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị lessonOrder kiểu Integer.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Integer getLessonOrder() { return lessonOrder; }

    /**
     * Phương thức thiết lập số thứ tự cho buổi học.
     * Hoạt động: Nhận tham số lessonOrder kiểu Integer và gán vào thuộc tính lessonOrder của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

    /**
     * Phương thức lấy ngày diễn ra buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về đối tượng LocalDate lưu trong thuộc tính lessonDate.
     * Tác giả: baodang96
     * @author baodang96
     */
    public LocalDate getLessonDate() { return lessonDate; }

    /**
     * Phương thức thiết lập ngày diễn ra buổi học.
     * Hoạt động: Nhận tham số lessonDate kiểu LocalDate và gán vào thuộc tính lessonDate của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

    /**
     * Phương thức lấy tổng số tiết của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị numPeriods kiểu Integer.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Integer getNumPeriods() { return numPeriods; }

    /**
     * Phương thức thiết lập tổng số tiết cho buổi học.
     * Hoạt động: Nhận tham số numPeriods kiểu Integer và gán vào thuộc tính numPeriods của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setNumPeriods(Integer numPeriods) { this.numPeriods = numPeriods; }

    /**
     * Phương thức lấy tiết bắt đầu của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị startPeriod kiểu Integer.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Integer getStartPeriod() { return startPeriod; }

    /**
     * Phương thức thiết lập tiết bắt đầu cho buổi học.
     * Hoạt động: Nhận tham số startPeriod kiểu Integer và gán vào thuộc tính startPeriod của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStartPeriod(Integer startPeriod) { this.startPeriod = startPeriod; }

    /**
     * Phương thức lấy tiết kết thúc của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị endPeriod kiểu Integer.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Integer getEndPeriod() { return endPeriod; }

    /**
     * Phương thức thiết lập tiết kết thúc cho buổi học.
     * Hoạt động: Nhận tham số endPeriod kiểu Integer và gán vào thuộc tính endPeriod của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

    /**
     * Phương thức lấy thời gian bắt đầu buổi học (định dạng HH:mm).
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thời gian lưu trong thuộc tính startTime.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStartTime() { return startTime; }

    /**
     * Phương thức thiết lập thời gian bắt đầu buổi học (định dạng HH:mm).
     * Hoạt động: Nhận tham số startTime kiểu String và gán vào thuộc tính startTime của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStartTime(String startTime) { this.startTime = startTime; }

    /**
     * Phương thức lấy thời gian kết thúc buổi học (định dạng HH:mm).
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thời gian lưu trong thuộc tính endTime.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getEndTime() { return endTime; }

    /**
     * Phương thức thiết lập thời gian kết thúc buổi học (định dạng HH:mm).
     * Hoạt động: Nhận tham số endTime kiểu String và gán vào thuộc tính endTime của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEndTime(String endTime) { this.endTime = endTime; }

    /**
     * Phương thức lấy ca học của buổi học (SANG, CHIEU, TOI).
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi ca học lưu trong thuộc tính shift.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getShift() { return shift; }

    /**
     * Phương thức thiết lập ca học cho buổi học.
     * Hoạt động: Nhận tham số shift kiểu String và gán vào thuộc tính shift của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setShift(String shift) { this.shift = shift; }

    /**
     * Phương thức lấy trạng thái hiện tại của buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi trạng thái lưu trong thuộc tính status.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStatus() { return status; }

    /**
     * Phương thức thiết lập trạng thái hiện tại cho buổi học.
     * Hoạt động: Nhận tham số status kiểu String và gán vào thuộc tính status của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStatus(String status) { this.status = status; }

    /**
     * Phương thức kiểm tra xem buổi học có thể được chỉnh sửa hay không.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị boolean lưu trong thuộc tính editable.
     * Tác giả: baodang96
     * @author baodang96
     */
    public boolean isEditable() { return editable; }

    /**
     * Phương thức thiết lập quyền cho phép chỉnh sửa buổi học.
     * Hoạt động: Nhận tham số editable kiểu boolean và gán vào thuộc tính editable của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEditable(boolean editable) { this.editable = editable; }

    /**
     * Phương thức lấy mã định danh phiên điểm danh QR gắn với buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi sessionId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSessionId() { return sessionId; }

    /**
     * Phương thức thiết lập mã định danh phiên điểm danh QR gắn với buổi học.
     * Hoạt động: Nhận tham số sessionId kiểu String và gán vào thuộc tính sessionId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    /**
     * Phương thức lấy trạng thái của phiên điểm danh QR gắn với buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi trạng thái lưu trong thuộc tính sessionStatus.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSessionStatus() { return sessionStatus; }

    /**
     * Phương thức thiết lập trạng thái cho phiên điểm danh QR gắn với buổi học.
     * Hoạt động: Nhận tham số sessionStatus kiểu String và gán vào thuộc tính sessionStatus của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionStatus(String sessionStatus) { this.sessionStatus = sessionStatus; }

    /**
     * Phương thức kiểm tra phiên điểm danh có được phép mở lại hay không.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính canReopen.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getCanReopen() { return canReopen; }

    /**
     * Phương thức thiết lập cờ cho phép mở lại phiên điểm danh.
     * Hoạt động: Nhận tham số canReopen kiểu Boolean và gán vào thuộc tính canReopen của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCanReopen(Boolean canReopen) { this.canReopen = canReopen; }

    /**
     * Phương thức kiểm tra phiên điểm danh của buổi học đã từng được mở lại hay chưa.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính hasReopened.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getHasReopened() { return hasReopened; }

    /**
     * Phương thức thiết lập cờ đánh dấu phiên điểm danh đã từng được mở lại.
     * Hoạt động: Nhận tham số hasReopened kiểu Boolean và gán vào thuộc tính hasReopened của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setHasReopened(Boolean hasReopened) { this.hasReopened = hasReopened; }

    /**
     * Phương thức lấy số lượng sinh viên đã điểm danh trong buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Long lưu trong thuộc tính attendanceCount.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getAttendanceCount() { return attendanceCount; }

    /**
     * Phương thức thiết lập số lượng sinh viên đã điểm danh trong buổi học.
     * Hoạt động: Nhận tham số attendanceCount kiểu Long và gán vào thuộc tính attendanceCount của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setAttendanceCount(Long attendanceCount) { this.attendanceCount = attendanceCount; }

    /**
     * Phương thức lấy tổng số sinh viên đăng ký trong lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Long lưu trong thuộc tính enrolledCount.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getEnrolledCount() { return enrolledCount; }

    /**
     * Phương thức thiết lập tổng số sinh viên đăng ký trong lớp học phần.
     * Hoạt động: Nhận tham số enrolledCount kiểu Long và gán vào thuộc tính enrolledCount của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEnrolledCount(Long enrolledCount) { this.enrolledCount = enrolledCount; }

    /**
     * Phương thức lấy tên lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên lớp lưu trong thuộc tính courseName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getCourseName() { return courseName; }

    /**
     * Phương thức thiết lập tên lớp học phần.
     * Hoạt động: Nhận tham số courseName kiểu String và gán vào thuộc tính courseName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseName(String courseName) { this.courseName = courseName; }

    /**
     * Phương thức lấy mã lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã lớp lưu trong thuộc tính courseCode.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getCourseCode() { return courseCode; }

    /**
     * Phương thức thiết lập mã lớp học phần.
     * Hoạt động: Nhận tham số courseCode kiểu String và gán vào thuộc tính courseCode của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    /**
     * Phương thức lấy tên môn học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên môn học lưu trong thuộc tính subjectName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSubjectName() { return subjectName; }

    /**
     * Phương thức thiết lập tên môn học.
     * Hoạt động: Nhận tham số subjectName kiểu String và gán vào thuộc tính subjectName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSubjectName(String subjectName) { this.subjectName = subjectName; }

    /**
     * Phương thức lấy mã môn học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã môn học lưu trong thuộc tính subjectCode.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSubjectCode() { return subjectCode; }

    /**
     * Phương thức thiết lập mã môn học.
     * Hoạt động: Nhận tham số subjectCode kiểu String và gán vào thuộc tính subjectCode của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSubjectCode(String subjectCode) { this.subjectCode = subjectCode; }

    /**
     * Phương thức lấy họ và tên giảng viên phụ trách.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên giảng viên lưu trong thuộc tính lecturerName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getLecturerName() { return lecturerName; }

    /**
     * Phương thức thiết lập họ và tên giảng viên phụ trách.
     * Hoạt động: Nhận tham số lecturerName kiểu String và gán vào thuộc tính lecturerName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

    /**
     * Phương thức lấy tên học kỳ của lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên học kỳ lưu trong thuộc tính semesterName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSemesterName() { return semesterName; }

    /**
     * Phương thức thiết lập tên học kỳ của lớp học phần.
     * Hoạt động: Nhận tham số semesterName kiểu String và gán vào thuộc tính semesterName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSemesterName(String semesterName) { this.semesterName = semesterName; }

    /**
     * Phương thức kiểm tra trạng thái hoạt động của lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính courseActive.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getCourseActive() { return courseActive; }

    /**
     * Phương thức thiết lập trạng thái hoạt động của lớp học phần.
     * Hoạt động: Nhận tham số courseActive kiểu Boolean và gán vào thuộc tính courseActive của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseActive(Boolean courseActive) { this.courseActive = courseActive; }

    /**
     * Phương thức kiểm tra xem có thể tạo mã QR điểm danh mới cho buổi học này hay không.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính canCreateQr.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getCanCreateQr() { return canCreateQr; }

    /**
     * Phương thức thiết lập cờ cho phép tạo mã QR điểm danh cho buổi học.
     * Hoạt động: Nhận tham số canCreateQr kiểu Boolean và gán vào thuộc tính canCreateQr của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCanCreateQr(Boolean canCreateQr) { this.canCreateQr = canCreateQr; }

    /**
     * Phương thức lấy trạng thái điểm danh cá nhân của sinh viên hiện tại trong buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi trạng thái lưu trong thuộc tính myAttendanceStatus.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getMyAttendanceStatus() { return myAttendanceStatus; }

    /**
     * Phương thức thiết lập trạng thái điểm danh cá nhân của sinh viên hiện tại trong buổi học.
     * Hoạt động: Nhận tham số myAttendanceStatus kiểu String và gán vào thuộc tính myAttendanceStatus của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setMyAttendanceStatus(String myAttendanceStatus) { this.myAttendanceStatus = myAttendanceStatus; }

    /**
     * Phương thức lấy chuỗi thời điểm sinh viên hiện tại đã quét mã điểm danh trong buổi học.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thời gian lưu trong thuộc tính myScannedAt.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getMyScannedAt() { return myScannedAt; }

    /**
     * Phương thức thiết lập chuỗi thời điểm sinh viên hiện tại đã quét mã điểm danh trong buổi học.
     * Hoạt động: Nhận tham số myScannedAt kiểu String và gán vào thuộc tính myScannedAt của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setMyScannedAt(String myScannedAt) { this.myScannedAt = myScannedAt; }
}
