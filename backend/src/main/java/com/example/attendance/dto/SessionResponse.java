package com.example.attendance.dto;

import java.time.Instant;

/**
 * DTO chứa thông tin phản hồi đầy đủ của một phiên điểm danh QR Code,
 * bao gồm thông tin lớp học phần, giảng viên, mã QR động, trạng thái phiên, cấu hình tọa độ GPS geofencing
 * và thông tin chi tiết buổi học theo thời khóa biểu gắn liền với phiên.
 * Tác giả: baodang96
 */
public class SessionResponse {
    // Mã định danh duy nhất của phiên điểm danh
    private String id;
    // Mã định danh của lớp học phần diễn ra phiên điểm danh
    private String classGroupId;
    // Tên hiển thị của lớp học phần
    private String classGroupName;
    // Tên môn học của lớp học phần
    private String courseName;
    // Mã học phần / mã môn học
    private String courseCode;
    // Mã định danh của giảng viên chủ trì phiên điểm danh
    private String lecturerId;
    // Họ và tên hiển thị của giảng viên chủ trì phiên điểm danh
    private String lecturerName;
    // Thời điểm bắt đầu mở phiên điểm danh
    private Instant startedAt;
    // Thời điểm kết thúc (đóng) phiên điểm danh
    private Instant endedAt;
    // Mã chuỗi token QR hiện tại dùng để sinh mã QR cho sinh viên quét điểm danh
    private String qrToken;
    // Chỉ số khung thời gian xoay vòng QR hiện tại: slot = floor(epochSeconds / qrRotationSeconds)
    private Long qrSlot;
    // Chữ ký HMAC-SHA256 tương ứng với cặp (qrToken, qrSlot) để chống dùng lại QR cũ
    private String qrSignature;
    // Chu kỳ xoay vòng mã QR (tính bằng giây, cấu hình từ QR_ROTATION_SECONDS, mặc định 15 giây)
    private Integer qrRotationSeconds;
    // Số giây còn lại trong khung thời gian QR hiện tại (đồng bộ đếm ngược phía client)
    private Integer qrSlotExpiresInSeconds;
    // Thời điểm hết hạn của mã qrToken hiện tại
    private Instant qrExpiresAt;
    // Trạng thái hoạt động hiện tại của phiên điểm danh (ví dụ: ACTIVE, CLOSED)
    private String status;
    // Số lượng sinh viên đã điểm danh thành công trong phiên
    private long attendanceCount;
    // Tổng sĩ số sinh viên đăng ký trong lớp học phần
    private long enrolledCount;
    // Vĩ độ GPS tâm vị trí lớp học để kiểm tra khoảng cách điểm danh
    private Double latitude;
    // Kinh độ GPS tâm vị trí lớp học để kiểm tra khoảng cách điểm danh
    private Double longitude;
    // Bán kính hợp lệ tối đa (tính bằng mét) cho phép sinh viên điểm danh quanh tâm GPS
    private Double maxRadiusMeters;
    // Cờ cho biết phiên điểm danh có đang bật kiểm tra giới hạn vị trí địa lý (geofencing) hay không
    private boolean geofencingEnabled;
    // Cờ cho biết giảng viên còn quyền mở lại phiên điểm danh này sau khi đã đóng hay không
    private boolean canReopen;
    // Thời điểm phiên điểm danh được giảng viên mở lại gần nhất
    private Instant reopenedAt;
    // Cờ đánh dấu phiên điểm danh này đã từng được mở lại ít nhất một lần hay chưa
    private boolean hasReopened;

    // Thông tin buổi học gắn với phiên điểm danh
    // Mã định danh của buổi học theo lịch trình gắn với phiên điểm danh
    private Long lessonId;
    // Số thứ tự của buổi học trong kế hoạch giảng dạy của lớp học phần
    private Integer lessonOrder;
    // Ngày diễn ra buổi học theo lịch (định dạng chuỗi ngày)
    private String lessonDate;
    // Tiết học bắt đầu của buổi học trong ngày
    private Integer startPeriod;
    // Tiết học kết thúc của buổi học trong ngày
    private Integer endPeriod;
    // Khung giờ bắt đầu của buổi học theo quy định tiết học (ví dụ: "07:00")
    private String lessonStartTime;
    // Khung giờ kết thúc của buổi học theo quy định tiết học (ví dụ: "09:30")
    private String lessonEndTime;

    /**
     * Khởi tạo đối tượng SessionResponse mặc định không tham số.
     * Tác giả: baodang96
     */
    public SessionResponse() {}

    /**
     * Lấy mã định danh của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi id.
     * Tác giả: baodang96
     */
    public String getId() { return id; }

    /**
     * Thiết lập mã định danh cho phiên điểm danh.
     * Nhận tham số đầu vào id và gán cho thuộc tính id.
     * Tác giả: baodang96
     */
    public void setId(String id) { this.id = id; }

    /**
     * Lấy mã định danh của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupId.
     * Tác giả: baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Thiết lập mã định danh cho lớp học phần.
     * Nhận tham số đầu vào classGroupId và gán cho thuộc tính classGroupId.
     * Tác giả: baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Lấy tên hiển thị của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupName.
     * Tác giả: baodang96
     */
    public String getClassGroupName() { return classGroupName; }

    /**
     * Cập nhật tên hiển thị cho lớp học phần.
     * Nhận tham số đầu vào classGroupName và gán cho thuộc tính classGroupName.
     * Tác giả: baodang96
     */
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    /**
     * Lấy tên môn học của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi courseName.
     * Tác giả: baodang96
     */
    public String getCourseName() { return courseName; }

    /**
     * Cập nhật tên môn học cho phiên điểm danh.
     * Nhận tham số đầu vào courseName và gán cho thuộc tính courseName.
     * Tác giả: baodang96
     */
    public void setCourseName(String courseName) { this.courseName = courseName; }

    /**
     * Lấy mã môn học / mã học phần của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi courseCode.
     * Tác giả: baodang96
     */
    public String getCourseCode() { return courseCode; }

    /**
     * Cập nhật mã môn học / mã học phần cho phiên điểm danh.
     * Nhận tham số đầu vào courseCode và gán cho thuộc tính courseCode.
     * Tác giả: baodang96
     */
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    /**
     * Lấy mã định danh của giảng viên phụ trách phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi lecturerId.
     * Tác giả: baodang96
     */
    public String getLecturerId() { return lecturerId; }

    /**
     * Thiết lập mã định danh của giảng viên phụ trách phiên điểm danh.
     * Nhận tham số đầu vào lecturerId và gán cho thuộc tính lecturerId.
     * Tác giả: baodang96
     */
    public void setLecturerId(String lecturerId) { this.lecturerId = lecturerId; }

    /**
     * Lấy họ và tên của giảng viên phụ trách phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi lecturerName.
     * Tác giả: baodang96
     */
    public String getLecturerName() { return lecturerName; }

    /**
     * Cập nhật họ và tên của giảng viên phụ trách phiên điểm danh.
     * Nhận tham số đầu vào lecturerName và gán cho thuộc tính lecturerName.
     * Tác giả: baodang96
     */
    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

    /**
     * Lấy thời điểm bắt đầu mở phiên điểm danh.
     * Không nhận tham số đầu vào, trả về đối tượng Instant startedAt.
     * Tác giả: baodang96
     */
    public Instant getStartedAt() { return startedAt; }

    /**
     * Thiết lập thời điểm bắt đầu mở phiên điểm danh.
     * Nhận tham số đầu vào startedAt kiểu Instant và gán cho thuộc tính startedAt.
     * Tác giả: baodang96
     */
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    /**
     * Lấy thời điểm kết thúc (đóng) phiên điểm danh.
     * Không nhận tham số đầu vào, trả về đối tượng Instant endedAt.
     * Tác giả: baodang96
     */
    public Instant getEndedAt() { return endedAt; }

    /**
     * Thiết lập thời điểm kết thúc (đóng) phiên điểm danh.
     * Nhận tham số đầu vào endedAt kiểu Instant và gán cho thuộc tính endedAt.
     * Tác giả: baodang96
     */
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }

    /**
     * Lấy chuỗi mã token QR hiện hành của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi qrToken.
     * Tác giả: baodang96
     */
    public String getQrToken() { return qrToken; }

    /**
     * Cập nhật chuỗi mã token QR hiện hành cho phiên điểm danh.
     * Nhận tham số đầu vào qrToken và gán cho thuộc tính qrToken.
     * Tác giả: baodang96
     */
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    /**
     * Lấy thời điểm hết hạn hiệu lực của mã token QR hiện tại.
     * Không nhận tham số đầu vào, trả về đối tượng Instant qrExpiresAt.
     * Tác giả: baodang96
     */
    public Instant getQrExpiresAt() { return qrExpiresAt; }

    /**
     * Thiết lập thời điểm hết hạn hiệu lực cho mã token QR hiện tại.
     * Nhận tham số đầu vào qrExpiresAt kiểu Instant và gán cho thuộc tính qrExpiresAt.
     * Tác giả: baodang96
     */
    public void setQrExpiresAt(Instant qrExpiresAt) { this.qrExpiresAt = qrExpiresAt; }

    /**
     * Lấy trạng thái hiện tại của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi status.
     * Tác giả: baodang96
     */
    public String getStatus() { return status; }

    /**
     * Cập nhật trạng thái hiện tại cho phiên điểm danh.
     * Nhận tham số đầu vào status và gán cho thuộc tính status.
     * Tác giả: baodang96
     */
    public void setStatus(String status) { this.status = status; }

    /**
     * Lấy tổng số lượt sinh viên đã điểm danh thành công trong phiên.
     * Không nhận tham số đầu vào, trả về giá trị long attendanceCount.
     * Tác giả: baodang96
     */
    public long getAttendanceCount() { return attendanceCount; }

    /**
     * Thiết lập tổng số lượt sinh viên đã điểm danh thành công trong phiên.
     * Nhận tham số đầu vào attendanceCount kiểu long và gán cho thuộc tính attendanceCount.
     * Tác giả: baodang96
     */
    public void setAttendanceCount(long attendanceCount) { this.attendanceCount = attendanceCount; }

    /**
     * Lấy tổng sĩ số sinh viên đăng ký của lớp học phần.
     * Không nhận tham số đầu vào, trả về giá trị long enrolledCount.
     * Tác giả: baodang96
     */
    public long getEnrolledCount() { return enrolledCount; }

    /**
     * Thiết lập tổng sĩ số sinh viên đăng ký của lớp học phần.
     * Nhận tham số đầu vào enrolledCount kiểu long và gán cho thuộc tính enrolledCount.
     * Tác giả: baodang96
     */
    public void setEnrolledCount(long enrolledCount) { this.enrolledCount = enrolledCount; }

    /**
     * Lấy vĩ độ GPS tâm kiểm tra khoảng cách của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double latitude.
     * Tác giả: baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Thiết lập vĩ độ GPS tâm kiểm tra khoảng cách cho phiên điểm danh.
     * Nhận tham số đầu vào latitude kiểu Double và gán cho thuộc tính latitude.
     * Tác giả: baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Lấy kinh độ GPS tâm kiểm tra khoảng cách của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double longitude.
     * Tác giả: baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Thiết lập kinh độ GPS tâm kiểm tra khoảng cách cho phiên điểm danh.
     * Nhận tham số đầu vào longitude kiểu Double và gán cho thuộc tính longitude.
     * Tác giả: baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Lấy bán kính hợp lệ tối đa (mét) tính từ tâm GPS của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double maxRadiusMeters.
     * Tác giả: baodang96
     */
    public Double getMaxRadiusMeters() { return maxRadiusMeters; }

    /**
     * Thiết lập bán kính hợp lệ tối đa (mét) tính từ tâm GPS của phiên điểm danh.
     * Nhận tham số đầu vào maxRadiusMeters kiểu Double và gán cho thuộc tính maxRadiusMeters.
     * Tác giả: baodang96
     */
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }

    /**
     * Kiểm tra xem phiên điểm danh có đang kích hoạt giới hạn vùng địa lý (geofencing) hay không.
     * Không nhận tham số đầu vào, trả về giá trị boolean geofencingEnabled.
     * Tác giả: baodang96
     */
    public boolean isGeofencingEnabled() { return geofencingEnabled; }

    /**
     * Thiết lập cờ trạng thái kích hoạt giới hạn vùng địa lý (geofencing) cho phiên điểm danh.
     * Nhận tham số đầu vào geofencingEnabled kiểu boolean và gán cho thuộc tính geofencingEnabled.
     * Tác giả: baodang96
     */
    public void setGeofencingEnabled(boolean geofencingEnabled) { this.geofencingEnabled = geofencingEnabled; }

    /**
     * Kiểm tra xem phiên điểm danh hiện tại có đủ điều kiện để giảng viên mở lại hay không.
     * Không nhận tham số đầu vào, trả về giá trị boolean canReopen.
     * Tác giả: baodang96
     */
    public boolean isCanReopen() { return canReopen; }

    /**
     * Thiết lập cờ cho phép mở lại phiên điểm danh.
     * Nhận tham số đầu vào canReopen kiểu boolean và gán cho thuộc tính canReopen.
     * Tác giả: baodang96
     */
    public void setCanReopen(boolean canReopen) { this.canReopen = canReopen; }

    /**
     * Lấy thời điểm phiên điểm danh được mở lại gần nhất.
     * Không nhận tham số đầu vào, trả về đối tượng Instant reopenedAt.
     * Tác giả: baodang96
     */
    public Instant getReopenedAt() { return reopenedAt; }

    /**
     * Thiết lập thời điểm phiên điểm danh được mở lại.
     * Nhận tham số đầu vào reopenedAt kiểu Instant và gán cho thuộc tính reopenedAt.
     * Tác giả: baodang96
     */
    public void setReopenedAt(Instant reopenedAt) { this.reopenedAt = reopenedAt; }

    /**
     * Kiểm tra xem phiên điểm danh đã từng được mở lại trước đó hay chưa.
     * Không nhận tham số đầu vào, trả về giá trị boolean hasReopened.
     * Tác giả: baodang96
     */
    public boolean isHasReopened() { return hasReopened; }

    /**
     * Thiết lập cờ đánh dấu phiên điểm danh đã từng được mở lại.
     * Nhận tham số đầu vào hasReopened kiểu boolean và gán cho thuộc tính hasReopened.
     * Tác giả: baodang96
     */
    public void setHasReopened(boolean hasReopened) { this.hasReopened = hasReopened; }

    /**
     * Lấy mã định danh của buổi học gắn với phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Long lessonId.
     * Tác giả: baodang96
     */
    public Long getLessonId() { return lessonId; }

    /**
     * Thiết lập mã định danh của buổi học gắn với phiên điểm danh.
     * Nhận tham số đầu vào lessonId kiểu Long và gán cho thuộc tính lessonId.
     * Tác giả: baodang96
     */
    public void setLessonId(Long lessonId) { this.lessonId = lessonId; }

    /**
     * Lấy số thứ tự của buổi học gắn với phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Integer lessonOrder.
     * Tác giả: baodang96
     */
    public Integer getLessonOrder() { return lessonOrder; }

    /**
     * Thiết lập số thứ tự của buổi học gắn với phiên điểm danh.
     * Nhận tham số đầu vào lessonOrder kiểu Integer và gán cho thuộc tính lessonOrder.
     * Tác giả: baodang96
     */
    public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

    /**
     * Lấy ngày diễn ra buổi học theo thời khóa biểu.
     * Không nhận tham số đầu vào, trả về chuỗi lessonDate.
     * Tác giả: baodang96
     */
    public String getLessonDate() { return lessonDate; }

    /**
     * Cập nhật ngày diễn ra buổi học theo thời khóa biểu.
     * Nhận tham số đầu vào lessonDate và gán cho thuộc tính lessonDate.
     * Tác giả: baodang96
     */
    public void setLessonDate(String lessonDate) { this.lessonDate = lessonDate; }

    /**
     * Lấy tiết học bắt đầu của buổi học.
     * Không nhận tham số đầu vào, trả về giá trị Integer startPeriod.
     * Tác giả: baodang96
     */
    public Integer getStartPeriod() { return startPeriod; }

    /**
     * Thiết lập tiết học bắt đầu cho buổi học.
     * Nhận tham số đầu vào startPeriod kiểu Integer và gán cho thuộc tính startPeriod.
     * Tác giả: baodang96
     */
    public void setStartPeriod(Integer startPeriod) { this.startPeriod = startPeriod; }

    /**
     * Lấy tiết học kết thúc của buổi học.
     * Không nhận tham số đầu vào, trả về giá trị Integer endPeriod.
     * Tác giả: baodang96
     */
    public Integer getEndPeriod() { return endPeriod; }

    /**
     * Thiết lập tiết học kết thúc cho buổi học.
     * Nhận tham số đầu vào endPeriod kiểu Integer và gán cho thuộc tính endPeriod.
     * Tác giả: baodang96
     */
    public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

    /**
     * Lấy thời gian bắt đầu dự kiến của buổi học theo tiết học.
     * Không nhận tham số đầu vào, trả về chuỗi lessonStartTime.
     * Tác giả: baodang96
     */
    public String getLessonStartTime() { return lessonStartTime; }

    /**
     * Cập nhật thời gian bắt đầu dự kiến của buổi học theo tiết học.
     * Nhận tham số đầu vào lessonStartTime và gán cho thuộc tính lessonStartTime.
     * Tác giả: baodang96
     */
    public void setLessonStartTime(String lessonStartTime) { this.lessonStartTime = lessonStartTime; }

    /**
     * Lấy thời gian kết thúc dự kiến của buổi học theo tiết học.
     * Không nhận tham số đầu vào, trả về chuỗi lessonEndTime.
     * Tác giả: baodang96
     */
    public String getLessonEndTime() { return lessonEndTime; }

    /**
     * Cập nhật thời gian kết thúc dự kiến của buổi học theo tiết học.
     * Nhận tham số đầu vào lessonEndTime và gán cho thuộc tính lessonEndTime.
     * Tác giả: baodang96
     */
    public void setLessonEndTime(String lessonEndTime) { this.lessonEndTime = lessonEndTime; }

    public Long getQrSlot() { return qrSlot; }
    public void setQrSlot(Long qrSlot) { this.qrSlot = qrSlot; }

    public String getQrSignature() { return qrSignature; }
    public void setQrSignature(String qrSignature) { this.qrSignature = qrSignature; }

    public Integer getQrRotationSeconds() { return qrRotationSeconds; }
    public void setQrRotationSeconds(Integer qrRotationSeconds) { this.qrRotationSeconds = qrRotationSeconds; }

    public Integer getQrSlotExpiresInSeconds() { return qrSlotExpiresInSeconds; }
    public void setQrSlotExpiresInSeconds(Integer qrSlotExpiresInSeconds) { this.qrSlotExpiresInSeconds = qrSlotExpiresInSeconds; }
}
