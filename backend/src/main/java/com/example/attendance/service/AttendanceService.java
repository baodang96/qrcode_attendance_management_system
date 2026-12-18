package com.example.attendance.service;

import com.example.attendance.dto.AttendanceResponse;
import com.example.attendance.entity.*;
import com.example.attendance.exception.DuplicateAttendanceException;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.messaging.AttendanceEventPublisher;
import com.example.attendance.messaging.AttendanceRecordedEvent;
import com.example.attendance.repository.*;
import com.example.attendance.util.GeoUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Dịch vụ xử lý nghiệp vụ điểm danh sinh viên bằng mã QR, kiểm tra định vị GPS (Geofencing),
 * chống gian lận trùng thiết bị (Device ID), cập nhật trạng thái điểm danh thủ công và truy xuất lịch sử điểm danh.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class AttendanceService {

    // Repository thao tác lưu trữ và truy vấn bản ghi điểm danh (AttendanceRecord)
    private final AttendanceRecordRepository attendanceRecordRepository;
    // Repository truy vấn thông tin tài khoản người dùng/sinh viên
    private final UserRepository userRepository;
    // Dịch vụ quản lý và kiểm tra tính hợp lệ của phiên điểm danh (ClassSession)
    private final SessionService sessionService;
    // Repository kiểm tra sinh viên có đăng ký thuộc lớp học phần của phiên điểm danh hay không
    private final StudentEnrollmentRepository enrollmentRepository;
    // Repository truy vấn trực tiếp thực thể phiên học (ClassSession) theo ID
    private final ClassSessionRepository sessionRepository;
    // Dịch vụ tính toán lại điểm chuyên cần cho sinh viên sau khi ghi nhận hoặc cập nhật điểm danh
    private final AttendanceScoreService scoreService;
    // Dịch vụ AI tự huấn luyện chấm điểm gian lận điểm danh (tùy chọn, không làm gián đoạn luồng chính)
    private AiAnalyticsService aiAnalyticsService;
    // Dịch vụ Redis chống quét trùng sinh viên (Set) và chống trùng Device ID (Hash HSETNX) tốc độ cao
    private RedisQrSessionCacheService redisQrSessionCacheService;
    // Publisher đẩy sự kiện attendance.recorded vào RabbitMQ để xử lý AI + tính điểm chuyên cần bất đồng bộ
    private AttendanceEventPublisher attendanceEventPublisher;
    // Dịch vụ xóa cache báo cáo & dự báo AI trong Redis khi dữ liệu điểm danh thay đổi
    private CacheInvalidationService cacheInvalidationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setAiAnalyticsService(AiAnalyticsService aiAnalyticsService) {
        this.aiAnalyticsService = aiAnalyticsService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setRedisQrSessionCacheService(RedisQrSessionCacheService redisQrSessionCacheService) {
        this.redisQrSessionCacheService = redisQrSessionCacheService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setAttendanceEventPublisher(AttendanceEventPublisher attendanceEventPublisher) {
        this.attendanceEventPublisher = attendanceEventPublisher;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setCacheInvalidationService(CacheInvalidationService cacheInvalidationService) {
        this.cacheInvalidationService = cacheInvalidationService;
    }

    /**
     * Khởi tạo AttendanceService với đầy đủ các repository và service phụ thuộc thông qua Constructor Injection.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceService(AttendanceRecordRepository attendanceRecordRepository,
                             UserRepository userRepository,
                             SessionService sessionService,
                             StudentEnrollmentRepository enrollmentRepository,
                             ClassSessionRepository sessionRepository,
                             AttendanceScoreService scoreService) {
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
        this.sessionService = sessionService;
        this.enrollmentRepository = enrollmentRepository;
        this.sessionRepository = sessionRepository;
        this.scoreService = scoreService;
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi chuỗi ký tự sang số nguyên kiểu Long một cách an toàn.
     * Nếu chuỗi null, rỗng hoặc không đúng định dạng số thì trả về null thay vì ném lỗi.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * Tìm kiếm và phân giải thực thể sinh viên (User) từ định danh chuỗi truyền vào.
     * Cách hoạt động: Thử chuyển chuỗi sang ID kiểu Long để tìm theo khóa chính trước; nếu không thấy sẽ lần lượt tìm theo mã số sinh viên (studentCode) rồi đến email.
     * Nếu tất cả đều không khớp sẽ ném ngoại lệ ResourceNotFoundException.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    private User resolveStudent(String studentId) {
        // Giá trị ID số nguyên của sinh viên được chuyển đổi từ chuỗi định danh đầu vào (nếu có thể)
        Long stdId = parseLong(studentId);
        return (stdId != null ? userRepository.findById(stdId) : Optional.<User>empty())
                .or(() -> userRepository.findByStudentCode(studentId))
                .or(() -> userRepository.findByEmail(studentId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
    }

    /**
     * Ghi nhận điểm danh cho sinh viên bằng mã QR mà không truyền tọa độ GPS và không có mã thiết bị.
     * Cách hoạt động: Chuyển tiếp lời gọi sang phương thức nạp chồng có tọa độ GPS với giá trị vĩ độ và kinh độ là null.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId) {
        return recordAttendance(qrToken, studentId, null, null);
    }

    /**
     * Ghi nhận điểm danh cho sinh viên bằng mã QR kèm tọa độ GPS nhưng không truyền mã định danh thiết bị (deviceId).
     * Cách hoạt động: Chuyển tiếp lời gọi sang phương thức xử lý chính recordAttendance đầy đủ 5 tham số với deviceId bằng null.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId, Double studentLat, Double studentLon) {
        return recordAttendance(qrToken, studentId, studentLat, studentLon, null);
    }

    /**
     * Xử lý nghiệp vụ chính ghi nhận điểm danh cho sinh viên khi quét mã QR.
     * Cách hoạt động:
     * 1. Tìm phiên học theo qrToken và xác thực phiên đang mở/mở lại cũng như mã QR chưa hết hạn.
     * 2. Phân giải thông tin sinh viên và kiểm tra sinh viên có nằm trong danh sách đăng ký lớp học phần đó không.
     * 3. Nếu phiên bật Geofencing, kiểm tra tọa độ GPS của sinh viên và tính khoảng cách Haversine so với bán kính phòng học cho phép.
     * 4. Kiểm tra chống điểm danh hộ trên cùng thiết bị (deviceId) trong cùng một phiên học và kiểm tra chống điểm danh trùng lặp.
     * 5. Tạo bản ghi AttendanceRecord (trạng thái VERIFIED hoặc LATE nếu phiên REOPENED), lưu DB, cập nhật lại điểm chuyên cần và trả về AttendanceResponse.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AttendanceResponse recordAttendance(String qrToken, String studentId, Double studentLat, Double studentLon, String deviceId) {
        // Phiên học hiện tại được tra cứu dựa trên chuỗi token mã QR mà sinh viên đã quét
        ClassSession session = sessionService.findByQrToken(qrToken);

        // Validate session is active and QR not expired
        sessionService.validateSessionForAttendance(session);

        // Thực thể tài khoản sinh viên thực hiện quét mã điểm danh
        User student = resolveStudent(studentId);

        // Validate student is enrolled in this class group
        if (!enrollmentRepository.existsByClassGroupIdAndStudentId(session.getCourse().getId(), student.getId())) {
            throw new IllegalArgumentException("Bạn không thuộc lớp học này, không thể điểm danh");
        }

        // Khoảng cách thực tế (tính bằng mét) từ vị trí GPS của sinh viên tới tâm phòng học của phiên điểm danh
        Double distanceMeters = null;
        if (session.isGeofencingEnabled()) {
            if (studentLat == null || studentLon == null) {
                throw new IllegalArgumentException("Phiên điểm danh này yêu cầu bật GPS. Vui lòng bật định vị trên thiết bị để điểm danh.");
            }
            distanceMeters = GeoUtils.haversineDistance(
                    session.getLatitude(), session.getLongitude(),
                    studentLat, studentLon
            );
            if (distanceMeters > session.getMaxRadiusMeters()) {
                throw new IllegalArgumentException(String.format(
                        "Bạn đang ở ngoài khu vực phòng học (khoảng cách: %.0fm, bán kính cho phép: %.0fm). Vui lòng di chuyển vào phòng học để điểm danh.",
                        distanceMeters, session.getMaxRadiusMeters()
                ));
            }
        }

        // Kiểm tra trùng Device ID trong cùng session (ưu tiên khóa atomic trên Redis Hash HSETNX, fallback DB)
        boolean acquiredDeviceLock = false;
        boolean acquiredStudentLock = false;
        String normalizedDeviceId = (deviceId != null && !deviceId.trim().isEmpty()) ? deviceId.trim() : null;

        if (normalizedDeviceId != null) {
            if (redisQrSessionCacheService != null && redisQrSessionCacheService.isAvailable()) {
                var deviceLockOpt = redisQrSessionCacheService.tryAcquireDeviceForSession(
                        session.getId(),
                        normalizedDeviceId,
                        student.getId(),
                        student.getName(),
                        student.getStudentCode()
                );
                if (deviceLockOpt.isPresent()) {
                    var lock = deviceLockOpt.get();
                    if (!lock.acquired()) {
                        String codeSuffix = (lock.ownerStudentCode() != null && !lock.ownerStudentCode().isEmpty())
                                ? " - MSSV: " + lock.ownerStudentCode()
                                : "";
                        throw new IllegalArgumentException("Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác (" +
                                lock.ownerName() + codeSuffix +
                                ") trong buổi học này! Mỗi thiết bị chỉ được phép điểm danh cho 1 tài khoản sinh viên duy nhất.");
                    }
                    acquiredDeviceLock = true;
                }
            }
            // Kiểm tra bổ sung dưới DB (bảo vệ khi Redis khởi động lại giữa phiên hoặc bị tắt)
            Optional<AttendanceRecord> existingDeviceRecord = attendanceRecordRepository.findFirstBySessionIdAndDeviceId(session.getId(), normalizedDeviceId);
            if (existingDeviceRecord.isPresent() && !existingDeviceRecord.get().getStudent().getId().equals(student.getId())) {
                if (acquiredDeviceLock) {
                    redisQrSessionCacheService.releaseDeviceForSession(session.getId(), normalizedDeviceId);
                }
                User otherStudent = existingDeviceRecord.get().getStudent();
                String codeSuffix = (otherStudent.getStudentCode() != null && !otherStudent.getStudentCode().isEmpty())
                        ? " - MSSV: " + otherStudent.getStudentCode()
                        : "";
                throw new IllegalArgumentException("Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác (" +
                        otherStudent.getName() + codeSuffix +
                        ") trong buổi học này! Mỗi thiết bị chỉ được phép điểm danh cho 1 tài khoản sinh viên duy nhất.");
            }
        }

        // Chống điểm danh trùng theo (sessionId, studentId): khóa atomic trên Redis Set (SADD), fallback DB
        if (redisQrSessionCacheService != null && redisQrSessionCacheService.isAvailable()) {
            var studentLockOpt = redisQrSessionCacheService.tryAcquireStudentCheckIn(session.getId(), student.getId());
            if (studentLockOpt.isPresent()) {
                if (!studentLockOpt.get()) {
                    if (acquiredDeviceLock) {
                        redisQrSessionCacheService.releaseDeviceForSession(session.getId(), normalizedDeviceId);
                    }
                    throw new DuplicateAttendanceException("Attendance already recorded for this session");
                }
                acquiredStudentLock = true;
            }
        }

        // Check for duplicate in DB
        if (attendanceRecordRepository.existsBySessionIdAndStudentId(session.getId(), student.getId())) {
            if (acquiredDeviceLock) {
                redisQrSessionCacheService.releaseDeviceForSession(session.getId(), normalizedDeviceId);
            }
            throw new DuplicateAttendanceException("Attendance already recorded for this session");
        }

        // Trạng thái xác thực điểm danh: ghi nhận đi muộn (LATE) nếu phiên được mở lại, ngược lại là hợp lệ đúng giờ (VERIFIED)
        VerificationStatus verificationStatus = (session.getStatus() == SessionStatus.REOPENED)
                ? VerificationStatus.LATE
                : VerificationStatus.VERIFIED;
        // Bản ghi điểm danh mới chuẩn bị lưu thông tin phiên học, sinh viên, vị trí GPS và mã thiết bị vào cơ sở dữ liệu
        AttendanceRecord record = new AttendanceRecord(session, student, verificationStatus);
        if (studentLat != null && studentLon != null) {
            record.setLatitude(studentLat);
            record.setLongitude(studentLon);
            record.setDistanceMeters(distanceMeters);
        }
        if (normalizedDeviceId != null) {
            record.setDeviceId(normalizedDeviceId);
        }
        try {
            record = attendanceRecordRepository.save(record);
        } catch (RuntimeException ex) {
            if (acquiredStudentLock) {
                redisQrSessionCacheService.releaseStudentCheckIn(session.getId(), student.getId());
            }
            if (acquiredDeviceLock) {
                redisQrSessionCacheService.releaseDeviceForSession(session.getId(), normalizedDeviceId);
            }
            throw ex;
        }

        final boolean usedPin = qrToken != null && qrToken.trim().toUpperCase().startsWith("PIN_");
        final Long savedRecordId = record.getId();
        final Long sessionId = session.getId();
        final Long courseId = session.getCourse() != null ? session.getCourse().getId() : null;
        final Long studentDbId = student.getId();
        final AttendanceRecord savedRecord = record;

        if (attendanceEventPublisher != null && attendanceEventPublisher.isEnabled()) {
            // Đẩy sự kiện attendance.recorded sang RabbitMQ sau khi transaction commit thành công
            runAfterCommit(() -> {
                AttendanceRecordedEvent event = new AttendanceRecordedEvent(
                        savedRecordId, sessionId, courseId, studentDbId, usedPin, Instant.now());
                boolean published = attendanceEventPublisher.publishAttendanceRecorded(event);
                if (!published) {
                    runPostAttendanceFallback(savedRecord, sessionId, courseId, usedPin);
                }
            });
        } else {
            // Fallback đồng bộ khi RabbitMQ tắt (test profile / môi trường không có broker)
            runPostAttendanceFallback(savedRecord, sessionId, courseId, usedPin);
        }

        // Thông điệp phản hồi kết quả điểm danh trả về cho ứng dụng phía sinh viên
        String message = (verificationStatus == VerificationStatus.LATE)
                ? "Điểm danh thành công (Ghi nhận đi học muộn)"
                : "Điểm danh thành công";
        return toResponse(record, message);
    }

    /**
     * Lấy danh sách trạng thái điểm danh của toàn bộ sinh viên thuộc lớp trong một phiên học cụ thể.
     * Cách hoạt động:
     * 1. Tìm phiên học theo sessionId (ném lỗi nếu không tồn tại).
     * 2. Lấy danh sách toàn bộ sinh viên đăng ký lớp học phần đó và danh sách các bản ghi đã điểm danh của phiên.
     * 3. Đối chiếu từng sinh viên trong lớp: nếu đã có bản ghi điểm danh thì chuyển sang AttendanceResponse thực tế;
     *    nếu chưa quét mã thì tạo một đối tượng AttendanceResponse giả định mang trạng thái REJECTED ("Vắng mặt").
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<AttendanceResponse> getAttendanceForSession(String sessionId) {
        // ID phiên học dạng số nguyên được phân tích từ tham số chuỗi đầu vào
        Long sid = parseLong(sessionId);
        // Thực thể phiên học được truy vấn từ cơ sở dữ liệu theo sid
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        // Danh sách tất cả bản ghi đăng ký học phần của sinh viên thuộc lớp của phiên học này
        var enrollments = enrollmentRepository.findByClassGroupId(session.getCourse().getId());
        // Danh sách các bản ghi điểm danh thực tế đã được ghi nhận trong phiên học này
        List<AttendanceRecord> existingRecords = attendanceRecordRepository.findBySessionId(session.getId());

        return enrollments.stream().map(enrollment -> {
            // Thông tin tài khoản sinh viên của lượt đăng ký học phần đang xét
            User student = enrollment.getStudent();
            // Kết quả tìm kiếm bản ghi điểm danh tương ứng của sinh viên này trong danh sách đã điểm danh
            var existingRecordOpt = existingRecords.stream()
                    .filter(r -> r.getStudent().getId().equals(student.getId()))
                    .findFirst();

            if (existingRecordOpt.isPresent()) {
                return toResponse(existingRecordOpt.get(), null);
            } else {
                // Đối tượng phản hồi đại diện cho sinh viên chưa điểm danh (mặc định đánh dấu vắng mặt)
                AttendanceResponse resp = new AttendanceResponse();
                resp.setId("absent-" + student.getId());
                resp.setSessionId(sessionId);
                resp.setStudentId(String.valueOf(student.getId()));
                resp.setStudentName(student.getName());
                resp.setStudentEmail(student.getEmail());
                resp.setScannedAt(null);
                resp.setVerificationStatus("REJECTED");
                resp.setNote("Vắng mặt");
                return resp;
            }
        }).collect(Collectors.toList());
    }

    /**
     * Cập nhật hoặc tạo mới thủ công bản ghi điểm danh cho một sinh viên trong phiên học (dành cho Giảng viên/Admin chỉnh sửa).
     * Cách hoạt động:
     * 1. Xác thực sự tồn tại của phiên học theo sessionId và phân giải thông tin sinh viên theo studentId.
     * 2. Chuyển đổi chuỗi trạng thái statusStr sang enum VerificationStatus (mặc định là VERIFIED nếu sai định dạng).
     * 3. Nếu sinh viên đã có bản ghi điểm danh trong phiên thì cập nhật trạng thái và ghi chú; nếu chưa có thì khởi tạo bản ghi mới.
     * 4. Lưu bản ghi vào DB, kích hoạt tính toán lại điểm chuyên cần của phiên học và trả về AttendanceResponse.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public AttendanceResponse updateAttendanceRecord(String sessionId, String studentId, String statusStr, String note) {
        // ID phiên học kiểu Long chuyển đổi từ chuỗi sessionId truyền vào
        Long sid = parseLong(sessionId);
        // Thực thể phiên học cần cập nhật dữ liệu điểm danh
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }

        // Thực thể sinh viên cần được chỉnh sửa trạng thái điểm danh
        User student = resolveStudent(studentId);

        // Giá trị enum trạng thái xác thực điểm danh sau khi chuẩn hóa từ chuỗi đầu vào
        VerificationStatus status;
        try {
            status = VerificationStatus.valueOf(statusStr.toUpperCase());
        } catch (Exception e) {
            status = VerificationStatus.VERIFIED;
        }

        // Kết quả tra cứu bản ghi điểm danh hiện có của sinh viên trong phiên học này
        var recordOpt = attendanceRecordRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
        // Thực thể bản ghi điểm danh sẽ được cập nhật hoặc khởi tạo mới để lưu xuống cơ sở dữ liệu
        AttendanceRecord record;
        if (recordOpt.isPresent()) {
            record = recordOpt.get();
            record.setVerificationStatus(status);
            record.setNote(note);
        } else {
            record = new AttendanceRecord(session, student, status);
            record.setNote(note);
        }

        record = attendanceRecordRepository.save(record);

        // Recalculate score if feature enabled
        try {
            scoreService.calculateScoresForSession(session.getId() != null ? session.getId().toString() : sessionId);
        } catch (Exception e) {
            // Ignore if scoring not configured
        }

        if (cacheInvalidationService != null && session.getCourse() != null) {
            cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
        }

        return toResponse(record, "Attendance updated successfully");
    }

    private void runPostAttendanceFallback(AttendanceRecord record, Long sessionId, Long courseId, boolean usedPin) {
        if (aiAnalyticsService != null) {
            aiAnalyticsService.scoreSingleRecordQuietly(record, usedPin);
        }
        try {
            scoreService.calculateScoresForSession(sessionId != null ? sessionId.toString() : null);
        } catch (Exception e) {
            // Ignore if scoring not configured
        }
        if (cacheInvalidationService != null) {
            cacheInvalidationService.evictCourseAttendanceCaches(courseId);
        }
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    /**
     * Truy xuất toàn bộ lịch sử các lần điểm danh của một sinh viên, sắp xếp theo thời gian quét mới nhất trước.
     * Cách hoạt động: Phân giải thông tin sinh viên từ studentId, truy vấn danh sách AttendanceRecord theo ID sinh viên và ánh xạ sang danh sách AttendanceResponse.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<AttendanceResponse> getAttendanceForStudent(String studentId) {
        // Thực thể sinh viên được xác định từ mã định danh truyền vào để tra cứu lịch sử điểm danh
        User student = resolveStudent(studentId);
        return attendanceRecordRepository.findByStudentIdOrderByScannedAtDesc(student.getId()).stream()
                .map(record -> toResponse(record, null))
                .collect(Collectors.toList());
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi thực thể AttendanceRecord sang đối tượng DTO AttendanceResponse kèm thông báo phản hồi.
     * Cách hoạt động: Sao chép an toàn các trường định danh phiên học, thông tin sinh viên, thời gian quét, trạng thái, ghi chú, tọa độ GPS, khoảng cách và mã thiết bị sang DTO.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    private AttendanceResponse toResponse(AttendanceRecord record, String message) {
        // Đối tượng DTO chứa dữ liệu điểm danh được đóng gói để trả về cho tầng Controller/API
        AttendanceResponse response = new AttendanceResponse();
        response.setId(record.getId() != null ? record.getId().toString() : null);
        response.setSessionId(record.getSession() != null && record.getSession().getId() != null ? record.getSession().getId().toString() : null);
        response.setStudentId(record.getStudent() != null && record.getStudent().getId() != null ? record.getStudent().getId().toString() : null);
        response.setStudentName(record.getStudent() != null ? record.getStudent().getName() : "");
        response.setStudentEmail(record.getStudent() != null ? record.getStudent().getEmail() : "");
        response.setScannedAt(record.getScannedAt());
        response.setVerificationStatus(record.getVerificationStatus().name());
        response.setNote(record.getNote());
        response.setMessage(message);
        response.setLatitude(record.getLatitude());
        response.setLongitude(record.getLongitude());
        response.setDistanceMeters(record.getDistanceMeters());
        response.setDeviceId(record.getDeviceId());
        response.setFraudScore(record.getFraudScore());
        response.setFraudLevel(record.getFraudLevel());
        if (record.getFraudReasons() != null && !record.getFraudReasons().isBlank()) {
            response.setFraudReasons(java.util.Arrays.stream(record.getFraudReasons().split(";\\s*"))
                    .filter(s -> !s.isBlank())
                    .collect(Collectors.toList()));
        }
        return response;
    }
}
