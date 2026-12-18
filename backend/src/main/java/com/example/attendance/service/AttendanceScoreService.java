package com.example.attendance.service;

import com.example.attendance.dto.*;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Lớp dịch vụ xử lý nghiệp vụ cấu hình điểm chuyên cần, tính toán điểm tự động,
 * điều chỉnh điểm thủ công và thống kê điểm chuyên cần cho các lớp học phần.
 *
 * @author baodang96
 */
@Service
public class AttendanceScoreService {

    // Repository quản lý truy vấn dữ liệu cấu hình điểm chuyên cần của lớp học phần
    private final AttendanceScoreConfigRepository configRepository;

    // Repository quản lý truy vấn và lưu trữ bản ghi điểm chuyên cần của sinh viên theo từng buổi học
    private final AttendanceScoreRepository scoreRepository;

    // Repository quản lý truy vấn thông tin lớp học phần (Course)
    private final CourseRepository courseRepository;

    // Repository quản lý truy vấn các phiên/buổi điểm danh (ClassSession)
    private final ClassSessionRepository sessionRepository;

    // Repository quản lý truy vấn danh sách sinh viên đăng ký tham gia lớp học phần
    private final StudentEnrollmentRepository enrollmentRepository;

    // Repository quản lý truy vấn lịch sử bản ghi điểm danh thực tế của sinh viên
    private final AttendanceRecordRepository attendanceRecordRepository;

    // Repository quản lý truy vấn thông tin tài khoản người dùng (sinh viên, giảng viên)
    private final UserRepository userRepository;

    // Dịch vụ xóa cache báo cáo & dự báo AI trong Redis khi giảng viên điều chỉnh điểm chuyên cần
    private CacheInvalidationService cacheInvalidationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setCacheInvalidationService(CacheInvalidationService cacheInvalidationService) {
        this.cacheInvalidationService = cacheInvalidationService;
    }

    /**
     * Hàm khởi tạo dịch vụ AttendanceScoreService với các dependency repository cần thiết
     * thông qua cơ chế Constructor Injection của Spring.
     *
     * @param configRepository repository cấu hình điểm chuyên cần
     * @param scoreRepository repository điểm chuyên cần theo buổi học
     * @param courseRepository repository lớp học phần
     * @param sessionRepository repository buổi điểm danh
     * @param enrollmentRepository repository đăng ký học phần của sinh viên
     * @param attendanceRecordRepository repository bản ghi điểm danh
     * @param userRepository repository thông tin người dùng
     * @author baodang96
     */
    public AttendanceScoreService(AttendanceScoreConfigRepository configRepository,
                                  AttendanceScoreRepository scoreRepository,
                                  CourseRepository courseRepository,
                                  ClassSessionRepository sessionRepository,
                                  StudentEnrollmentRepository enrollmentRepository,
                                  AttendanceRecordRepository attendanceRecordRepository,
                                  UserRepository userRepository) {
        this.configRepository = configRepository;
        this.scoreRepository = scoreRepository;
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
    }

    /**
     * Hàm tiện ích chuyển đổi chuỗi ký tự đầu vào sang kiểu số nguyên dài (Long).
     * Kiểm tra chuỗi rỗng hoặc null trước khi cắt khoảng trắng và ép kiểu; nếu sai định dạng số thì trả về null.
     *
     * @param val chuỗi ký tự biểu diễn ID hoặc số cần chuyển đổi
     * @return giá trị kiểu Long tương ứng, hoặc null nếu chuỗi rỗng/không hợp lệ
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
     * Hàm tra cứu và xác định thực thể sinh viên (User) dựa trên chuỗi định danh đa năng.
     * Lần lượt thử tìm theo ID số tự tăng, nếu không thấy sẽ tìm theo mã số sinh viên (studentCode),
     * sau đó tìm theo địa chỉ email; ném ngoại lệ ResourceNotFoundException nếu không tìm thấy.
     *
     * @param studentId chuỗi định danh sinh viên (ID, mã sinh viên hoặc email)
     * @return đối tượng User đại diện cho sinh viên tìm được
     * @author baodang96
     */
    private User resolveStudent(String studentId) {
        // Giá trị ID dạng số Long được phân tích từ chuỗi định danh sinh viên (null nếu không phải số)
        Long stdId = parseLong(studentId);
        return (stdId != null ? userRepository.findById(stdId) : Optional.<User>empty())
                .or(() -> userRepository.findByStudentCode(studentId))
                .or(() -> userRepository.findByEmail(studentId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
    }

    /**
     * Lấy thông tin cấu hình tính điểm chuyên cần của một lớp học phần.
     * Kiểm tra sự tồn tại của lớp học phần theo classGroupId, sau đó truy vấn cấu hình điểm từ cơ sở dữ liệu;
     * nếu lớp chưa từng được thiết lập cấu hình thì khởi tạo một đối tượng cấu hình mặc định (chưa bật) và chuyển sang DTO trả về.
     *
     * @param classGroupId chuỗi ID của lớp học phần cần lấy cấu hình
     * @return đối tượng ScoreConfigResponse chứa thông tin cấu hình điểm chuyên cần
     * @author baodang96
     */
    public ScoreConfigResponse getConfig(String classGroupId) {
        // ID dạng số Long của lớp học phần sau khi chuyển đổi từ chuỗi classGroupId
        Long cid = parseLong(classGroupId);
        // Thực thể lớp học phần truy vấn từ cơ sở dữ liệu theo cid
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        // Đối tượng cấu hình điểm chuyên cần của lớp học phần (hoặc cấu hình mặc định mới nếu chưa tồn tại trong DB)
        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        return toConfigResponse(config);
    }

    /**
     * Lưu mới hoặc cập nhật cấu hình tính điểm chuyên cần cho một lớp học phần.
     * Kiểm tra lớp học phần có tồn tại và còn đang hoạt động hay không, cập nhật các thông số điểm gốc,
     * mức trừ vắng mặt, mức trừ đi muộn và trạng thái bật/tắt vào DB. Nếu cấu hình được bật (enabled = true),
     * tự động kích hoạt tính toán lại điểm chuyên cần cho toàn bộ các buổi học của lớp học phần đó.
     *
     * @param classGroupId chuỗi ID của lớp học phần cần lưu cấu hình
     * @param request đối tượng chứa dữ liệu cấu hình điểm mới từ phía client
     * @return đối tượng ScoreConfigResponse phản ánh cấu hình sau khi đã lưu
     * @author baodang96
     */
    @Transactional
    public ScoreConfigResponse saveOrUpdateConfig(String classGroupId, ScoreConfigRequest request) {
        // ID dạng số Long của lớp học phần cần cập nhật cấu hình
        Long cid = parseLong(classGroupId);
        // Thực thể lớp học phần được tìm trong DB dựa trên cid
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thay đổi cấu hình điểm!");
        }

        // Đối tượng cấu hình điểm hiện có của lớp học phần hoặc tạo mới nếu chưa có
        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        config.setEnabled(request.getEnabled());
        if (request.getDefaultScore() != null) config.setDefaultScore(request.getDefaultScore());
        if (request.getAbsentPenalty() != null) config.setAbsentPenalty(request.getAbsentPenalty());
        if (request.getLatePenalty() != null) config.setLatePenalty(request.getLatePenalty());

        config = configRepository.save(config);

        // If enabled, trigger automatic score calculation for all sessions in this course
        if (Boolean.TRUE.equals(config.getEnabled())) {
            calculateScoresForClassGroupInternal(course.getId(), config);
        }

        return toConfigResponse(config);
    }

    /**
     * Thực hiện tính toán điểm chuyên cần cho tất cả các buổi học trong một lớp học phần.
     * Xác thực sự tồn tại của lớp học phần và cấu hình tính điểm tương ứng trong cơ sở dữ liệu,
     * sau đó gọi hàm nội bộ để duyệt và tính điểm cho từng phiên điểm danh.
     *
     * @param classGroupId chuỗi ID của lớp học phần cần tính lại điểm
     * @author baodang96
     */
    @Transactional
    public void calculateScoresForClassGroup(String classGroupId) {
        // ID dạng số Long của lớp học phần được chuyển đổi từ tham số đầu vào
        Long cid = parseLong(classGroupId);
        // Thực thể lớp học phần truy vấn từ DB để kiểm tra tính hợp lệ
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        // Cấu hình tính điểm chuyên cần đã được thiết lập cho lớp học phần này
        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Scoring configuration not set for course: " + classGroupId));

        calculateScoresForClassGroupInternal(cid, config);
    }

    /**
     * Hàm nội bộ thực hiện lặp qua toàn bộ danh sách các buổi điểm danh của một lớp học phần
     * và gọi xử lý tính điểm chi tiết cho từng buổi dựa trên cấu hình điểm đã truyền vào.
     *
     * @param courseId ID của lớp học phần cần tính điểm
     * @param config đối tượng cấu hình quy tắc cộng/trừ điểm chuyên cần
     * @author baodang96
     */
    private void calculateScoresForClassGroupInternal(Long courseId, AttendanceScoreConfig config) {
        // Danh sách tất cả các buổi học/phiên điểm danh thuộc về lớp học phần
        List<ClassSession> sessions = sessionRepository.findByCourseId(courseId);
        // Duyệt qua từng phiên điểm danh session để tính điểm cho sinh viên trong phiên đó
        for (ClassSession session : sessions) {
            calculateScoresForSessionInternal(session, config);
        }
    }

    /**
     * Tính toán điểm chuyên cần cho một phiên điểm danh cụ thể dựa trên dữ liệu điểm danh và cấu hình của lớp.
     * Kiểm tra ID phiên hợp lệ, tìm thông tin phiên học và kiểm tra xem cấu hình tính điểm của lớp có đang bật hay không;
     * nếu đang bật thì tiến hành tính điểm cho tất cả sinh viên đăng ký trong lớp ở phiên đó.
     *
     * @param sessionId chuỗi ID của phiên điểm danh cần tính điểm
     * @author baodang96
     */
    @Transactional
    public void calculateScoresForSession(String sessionId) {
        // ID dạng số Long của phiên điểm danh sau khi ép kiểu từ chuỗi
        Long sid = parseLong(sessionId);
        if (sid == null) return;
        // Thực thể phiên điểm danh truy vấn từ cơ sở dữ liệu theo sid
        ClassSession session = sessionRepository.findById(sid)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        // Optional chứa cấu hình điểm chuyên cần của lớp học phần gắn với phiên điểm danh này
        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(session.getCourse().getId());
        if (configOpt.isEmpty() || Boolean.FALSE.equals(configOpt.get().getEnabled())) {
            return;
        }

        calculateScoresForSessionInternal(session, configOpt.get());
    }

    /**
     * Hàm nội bộ tính toán và lưu điểm chuyên cần cho từng sinh viên trong một phiên điểm danh cụ thể.
     * Lấy danh sách sinh viên đăng ký lớp và các bản ghi điểm danh của phiên, ghép cặp theo ID sinh viên.
     * Bỏ qua các bản ghi điểm đã được giảng viên điều chỉnh thủ công trước đó; với các sinh viên còn lại,
     * đối chiếu trạng thái xác thực điểm danh (VERIFIED, LATE, EXCUSED, ABSENT hoặc không hợp lệ) với cấu hình
     * để tính mức điểm điều chỉnh và lý do tương ứng rồi lưu xuống cơ sở dữ liệu.
     *
     * @param session thực thể phiên điểm danh đang xét
     * @param config cấu hình mức điểm phạt vắng mặt / đi muộn của lớp học phần
     * @author baodang96
     */
    private void calculateScoresForSessionInternal(ClassSession session, AttendanceScoreConfig config) {
        // ID của lớp học phần chứa phiên điểm danh hiện tại
        Long courseId = session.getCourse().getId();
        // Danh sách đăng ký học phần của toàn bộ sinh viên thuộc lớp học phần này
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(courseId);
        // Danh sách các bản ghi điểm danh thực tế đã ghi nhận trong phiên học này
        List<AttendanceRecord> records = attendanceRecordRepository.findBySessionId(session.getId());

        // Bảng ánh xạ từ ID sinh viên sang bản ghi điểm danh tương ứng để tra cứu nhanh với độ phức tạp O(1)
        Map<Long, AttendanceRecord> studentRecordMap = records.stream()
                .collect(Collectors.toMap(r -> r.getStudent().getId(), r -> r, (r1, r2) -> r1));

        // Duyệt qua từng bản ghi đăng ký học phần enrollment để tính điểm cho mỗi sinh viên trong lớp
        for (StudentEnrollment enrollment : enrollments) {
            // Thực thể tài khoản sinh viên lấy từ thông tin đăng ký lớp
            User student = enrollment.getStudent();
            // Bản ghi điểm danh của sinh viên trong phiên học này (null nếu sinh viên không quét mã/điểm danh)
            AttendanceRecord record = studentRecordMap.get(student.getId());

            // Bản ghi điểm chuyên cần hiện có của sinh viên trong phiên học (nếu đã từng được tính trước đó)
            Optional<AttendanceScore> existingScoreOpt = scoreRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
            if (existingScoreOpt.isPresent() && existingScoreOpt.get().getAdjustedBy() != null) {
                continue;
            }

            // Biến lưu số điểm cộng/trừ của sinh viên trong buổi học này dựa theo trạng thái điểm danh
            double score;
            // Biến lưu chuỗi mô tả lý do cộng/trừ điểm tương ứng với trạng thái điểm danh
            String reason;

            if (record == null || record.getVerificationStatus() == VerificationStatus.ABSENT) {
                score = -config.getAbsentPenalty();
                reason = "Vắng mặt (-" + config.getAbsentPenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.VERIFIED) {
                score = 0.0;
                reason = "Có mặt đúng giờ";
            } else if (record.getVerificationStatus() == VerificationStatus.LATE) {
                score = -config.getLatePenalty();
                reason = "Đi học muộn (-" + config.getLatePenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.EXCUSED) {
                score = 0.0;
                reason = "Vắng có phép (0 điểm trừ)";
            } else {
                score = -config.getAbsentPenalty();
                reason = "Không hợp lệ / Từ chối (-" + config.getAbsentPenalty() + ")";
            }

            // Biến hằng cục bộ lưu giá trị điểm cuối cùng để sử dụng hợp lệ bên trong biểu thức lambda khởi tạo đối tượng
            final double finalScore = score;
            // Biến hằng cục bộ lưu lý do điểm cuối cùng để sử dụng hợp lệ bên trong biểu thức lambda khởi tạo đối tượng
            final String finalReason = reason;
            // Thực thể điểm chuyên cần sẽ được cập nhật (lấy bản ghi cũ nếu có hoặc khởi tạo bản ghi mới)
            AttendanceScore attendanceScore = existingScoreOpt.orElseGet(() -> new AttendanceScore(session, student, finalScore, finalReason));
            attendanceScore.setScore(finalScore);
            attendanceScore.setReason(finalReason);
            scoreRepository.save(attendanceScore);
        }
    }

    /**
     * Cho phép giảng viên điều chỉnh thủ công điểm chuyên cần của một sinh viên tại một buổi học cụ thể.
     * Kiểm tra sự tồn tại của phiên học, trạng thái còn hoạt động của lớp học phần và tính hợp lệ của lý do điều chỉnh;
     * xác định sinh viên và giảng viên thực hiện, cập nhật điểm mới kèm lý do và gắn dấu giảng viên điều chỉnh để không bị ghi đè khi tính tự động.
     *
     * @param sessionId chuỗi ID của phiên điểm danh cần sửa điểm
     * @param studentId chuỗi định danh của sinh viên được điều chỉnh điểm
     * @param request đối tượng chứa mức điểm mới và lý do điều chỉnh
     * @param lecturerId chuỗi ID của giảng viên thực hiện thao tác điều chỉnh
     * @return đối tượng AttendanceScoreResponse biểu diễn thông tin điểm sau khi chỉnh sửa
     * @author baodang96
     */
    @Transactional
    public AttendanceScoreResponse adjustScore(String sessionId, String studentId, AdjustScoreRequest request, String lecturerId) {
        // ID dạng số Long của phiên điểm danh cần điều chỉnh điểm
        Long sid = parseLong(sessionId);
        // Thực thể phiên điểm danh tìm được từ cơ sở dữ liệu
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }
        if (!session.getCourse().calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể điều chỉnh điểm!");
        }

        if (request.getReason() == null || request.getReason().trim().isEmpty()) {
            throw new IllegalArgumentException("Lý do điều chỉnh điểm là bắt buộc");
        }

        // Thực thể sinh viên được xác định từ chuỗi định danh studentId
        User student = resolveStudent(studentId);
        // ID dạng số Long của giảng viên thực hiện điều chỉnh điểm
        Long lecId = parseLong(lecturerId);
        // Thực thể tài khoản giảng viên truy vấn từ DB (null nếu không tìm thấy hoặc lecId rỗng)
        User lecturer = (lecId != null) ? userRepository.findById(lecId).orElse(null) : null;

        // Bản ghi điểm chuyên cần của sinh viên trong buổi học (lấy từ DB hoặc tạo mới nếu chưa có)
        AttendanceScore score = scoreRepository.findBySessionIdAndStudentId(session.getId(), student.getId())
                .orElseGet(() -> new AttendanceScore(session, student, request.getScore(), request.getReason().trim()));

        score.setScore(request.getScore());
        score.setReason(request.getReason().trim());
        score.setAdjustedBy(lecturer);

        score = scoreRepository.save(score);
        if (cacheInvalidationService != null && session.getCourse() != null) {
            cacheInvalidationService.evictCourseAttendanceCaches(session.getCourse().getId());
        }
        return toScoreResponse(score);
    }

    /**
     * Lấy bảng tổng hợp điểm chuyên cần của toàn bộ sinh viên trong một lớp học phần qua tất cả các buổi học.
     * Truy vấn cấu hình điểm gốc (mặc định 10.0), danh sách sinh viên đăng ký, danh sách buổi học theo thứ tự thời gian,
     * và toàn bộ bản ghi điểm của lớp. Gom nhóm điểm theo từng sinh viên, tính tổng điểm cộng/trừ qua từng buổi,
     * giới hạn tổng điểm trong khoảng từ 0.0 đến 10.0 và làm tròn 2 chữ số thập phân để trả về danh sách tổng hợp.
     *
     * @param classGroupId chuỗi ID của lớp học phần cần lấy bảng điểm
     * @return danh sách StudentScoreSummary chứa chi tiết điểm từng buổi và tổng điểm của mỗi sinh viên
     * @author baodang96
     */
    public List<StudentScoreSummary> getScoresForClassGroup(String classGroupId) {
        // ID dạng số Long của lớp học phần cần truy vấn bảng điểm
        Long cid = parseLong(classGroupId);
        if (cid == null) return Collections.emptyList();

        // Cấu hình điểm chuyên cần của lớp học phần (null nếu lớp chưa lưu cấu hình)
        AttendanceScoreConfig config = configRepository.findByCourseId(cid).orElse(null);
        // Điểm chuyên cần khởi đầu mặc định của sinh viên (lấy từ cấu hình hoặc mặc định là 10.0)
        double defaultScore = (config != null && config.getDefaultScore() != null) ? config.getDefaultScore() : 10.0;

        // Danh sách sinh viên đã đăng ký tham gia lớp học phần
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(cid);
        // Danh sách các buổi điểm danh của lớp được sắp xếp tăng dần theo thời gian bắt đầu
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);
        // Toàn bộ các bản ghi điểm chuyên cần của tất cả sinh viên trong lớp học phần này
        List<AttendanceScore> allScores = scoreRepository.findBySession_Course_Id(cid);

        // Bảng gom nhóm danh sách các bản ghi điểm chuyên cần theo ID của từng sinh viên
        Map<Long, List<AttendanceScore>> studentScoresMap = allScores.stream()
                .collect(Collectors.groupingBy(s -> s.getStudent().getId()));

        // Danh sách kết quả tổng hợp điểm chuyên cần của từng sinh viên để trả về
        List<StudentScoreSummary> summaries = new ArrayList<>();

        // Duyệt qua từng sinh viên đăng ký trong lớp để tổng hợp điểm qua các buổi học
        for (StudentEnrollment enrollment : enrollments) {
            // Thực thể sinh viên đang được tổng hợp điểm
            User student = enrollment.getStudent();
            // Danh sách các bản ghi điểm chuyên cần của riêng sinh viên này trong lớp
            List<AttendanceScore> studentScores = studentScoresMap.getOrDefault(student.getId(), Collections.emptyList());

            // Bảng ánh xạ từ ID phiên điểm danh sang bản ghi điểm của sinh viên tại phiên đó
            Map<Long, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

            // Danh sách DTO phản hồi điểm chi tiết của sinh viên ứng với từng buổi học
            List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
            // Tổng số điểm cộng/trừ tích lũy của sinh viên qua tất cả các buổi học đã có điểm
            double totalAdjustments = 0.0;
            // Biến đếm số thứ tự buổi học dự phòng khi buổi học không gắn với thứ tự bài học (lessonOrder)
            int sessionIndex = 1;

            // Duyệt qua từng buổi học theo thứ tự thời gian để xây dựng chi tiết điểm từng buổi
            for (ClassSession session : sessions) {
                // Bản ghi điểm của sinh viên ở buổi học hiện tại (null nếu buổi này chưa tính điểm)
                AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
                // Đối tượng DTO chứa thông tin điểm của sinh viên cho buổi học hiện tại
                AttendanceScoreResponse resp;
                if (scoreObj != null) {
                    resp = toScoreResponse(scoreObj);
                    totalAdjustments += scoreObj.getScore();
                } else {
                    resp = new AttendanceScoreResponse();
                    resp.setSessionId(String.valueOf(session.getId()));
                    resp.setStudentId(String.valueOf(student.getId()));
                    resp.setStudentName(student.getName());
                    resp.setStudentEmail(student.getEmail());
                    resp.setScore(0.0);
                    resp.setReason("Chưa có điểm");
                    resp.setIsManuallyAdjusted(false);
                }
                // Số thứ tự hiển thị của buổi học (ưu tiên lấy từ lessonOrder của bài học, nếu không có thì dùng sessionIndex)
                int displaySessionNum = (session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                        ? session.getLesson().getLessonOrder()
                        : sessionIndex;
                resp.setSessionNumber(displaySessionNum);
                if (session.getStartedAt() != null) {
                    resp.setSessionStartedAt(session.getStartedAt());
                }
                sessionResponses.add(resp);
                sessionIndex++;
            }

            // Tổng điểm chuyên cần cuối cùng của sinh viên (giới hạn trong đoạn 0.0 đến 10.0 và làm tròn 2 chữ số thập phân)
            double totalScore = Math.max(0.0, Math.min(10.0, defaultScore + totalAdjustments));
            totalScore = Math.round(totalScore * 100.0) / 100.0;

            // Đối tượng tổng hợp kết quả điểm chuyên cần của một sinh viên trong lớp học phần
            StudentScoreSummary summary = new StudentScoreSummary();
            summary.setStudentId(String.valueOf(student.getId()));
            summary.setStudentName(student.getName());
            summary.setStudentEmail(student.getEmail());
            summary.setSessionScores(sessionResponses);
            summary.setTotalScore(totalScore);
            summary.setAverageScore(totalScore);

            summaries.add(summary);
        }

        return summaries;
    }

    /**
     * Lấy chi tiết điểm chuyên cần theo từng buổi và tổng điểm của một sinh viên cụ thể trong một lớp học phần.
     * Tra cứu thông tin sinh viên, cấu hình điểm mặc định của lớp, danh sách các buổi học và các bản ghi điểm của sinh viên đó;
     * tổng hợp điểm điều chỉnh qua từng buổi, kẹp giá trị tổng điểm trong khoảng 0.0 - 10.0 và trả về đối tượng tóm tắt.
     *
     * @param studentId chuỗi định danh của sinh viên cần xem điểm
     * @param classGroupId chuỗi ID của lớp học phần
     * @return đối tượng StudentScoreSummary chứa chi tiết điểm từng buổi và tổng điểm của sinh viên
     * @author baodang96
     */
    public StudentScoreSummary getScoresForStudentInClass(String studentId, String classGroupId) {
        // Thực thể sinh viên được phân giải từ chuỗi định danh studentId
        User student = resolveStudent(studentId);
        // ID dạng số Long của lớp học phần cần xem điểm
        Long cid = parseLong(classGroupId);
        if (cid == null) return new StudentScoreSummary();

        // Optional chứa cấu hình điểm chuyên cần của lớp học phần nếu có
        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(cid);
        // Điểm gốc mặc định của lớp học phần (nếu chưa cấu hình thì mặc định là 10.0)
        double defaultScore = configOpt.map(AttendanceScoreConfig::getDefaultScore).orElse(10.0);

        // Danh sách tất cả các buổi học của lớp sắp xếp tăng dần theo thời điểm bắt đầu
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);
        // Danh sách các bản ghi điểm chuyên cần của riêng sinh viên này trong lớp học phần
        List<AttendanceScore> studentScores = scoreRepository.findByStudentIdAndSession_Course_Id(student.getId(), cid);

        // Bảng ánh xạ từ ID buổi học sang bản ghi điểm chuyên cần tương ứng của sinh viên
        Map<Long, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

        // Danh sách DTO chứa thông tin điểm từng buổi học của sinh viên
        List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
        // Tổng điểm cộng/trừ tích lũy qua các buổi học của sinh viên
        double totalAdjustments = 0.0;
        // Chỉ số đếm thứ tự buổi học bắt đầu từ 1
        int sessionIndex = 1;

        // Duyệt qua từng buổi học để ghép thông tin điểm hoặc khởi tạo trạng thái chưa có điểm
        for (ClassSession session : sessions) {
            // Bản ghi điểm chuyên cần của sinh viên ứng với buổi học đang xét
            AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
            // Đối tượng DTO phản hồi điểm của buổi học đang xét
            AttendanceScoreResponse resp;
            if (scoreObj != null) {
                resp = toScoreResponse(scoreObj);
                totalAdjustments += scoreObj.getScore();
            } else {
                resp = new AttendanceScoreResponse();
                resp.setSessionId(String.valueOf(session.getId()));
                resp.setStudentId(String.valueOf(student.getId()));
                resp.setStudentName(student.getName());
                resp.setStudentEmail(student.getEmail());
                resp.setScore(0.0);
                resp.setReason("Chưa có điểm");
                resp.setIsManuallyAdjusted(false);
            }
            // Số thứ tự hiển thị của buổi học (lấy theo thứ tự bài học nếu có, ngược lại dùng biến đếm sessionIndex)
            int displaySessionNum = (session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                    ? session.getLesson().getLessonOrder()
                    : sessionIndex;
            resp.setSessionNumber(displaySessionNum);
            if (session.getStartedAt() != null) {
                resp.setSessionStartedAt(session.getStartedAt());
            }
            sessionResponses.add(resp);
            sessionIndex++;
        }

        // Tổng điểm chuyên cần của sinh viên sau khi cộng điểm gốc với tổng điểm điều chỉnh (giới hạn 0.0 - 10.0)
        double totalScore = Math.max(0.0, Math.min(10.0, defaultScore + totalAdjustments));
        totalScore = Math.round(totalScore * 100.0) / 100.0;

        // Đối tượng DTO tổng hợp điểm chuyên cần của sinh viên để trả về cho client
        StudentScoreSummary summary = new StudentScoreSummary();
        summary.setStudentId(String.valueOf(student.getId()));
        summary.setStudentName(student.getName());
        summary.setStudentEmail(student.getEmail());
        summary.setSessionScores(sessionResponses);
        summary.setTotalScore(totalScore);
        summary.setAverageScore(totalScore);

        return summary;
    }

    /**
     * Tổng hợp số liệu thống kê điểm chuyên cần cho toàn bộ một lớp học phần.
     * Tính điểm trung bình chung của cả lớp dựa trên bảng tổng hợp điểm của các sinh viên,
     * đồng thời thống kê điểm biến động trung bình và tổng số sinh viên có điểm theo từng buổi học.
     *
     * @param classGroupId chuỗi ID của lớp học phần cần lấy thống kê
     * @return đối tượng ClassScoreStatistics chứa thông tin thống kê tổng quan và theo từng buổi của lớp
     * @author baodang96
     */
    public ClassScoreStatistics getClassStatistics(String classGroupId) {
        // ID dạng số Long của lớp học phần cần thống kê
        Long cid = parseLong(classGroupId);
        // Thực thể lớp học phần truy vấn từ cơ sở dữ liệu theo cid
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        // Optional chứa cấu hình điểm chuyên cần của lớp học phần
        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(cid);
        // Cờ cho biết tính năng tính điểm chuyên cần của lớp hiện đang bật hay tắt
        boolean enabled = configOpt.map(AttendanceScoreConfig::getEnabled).orElse(false);

        // Danh sách tổng hợp điểm chuyên cần của toàn bộ sinh viên trong lớp
        List<StudentScoreSummary> studentSummaries = getScoresForClassGroup(classGroupId);
        // Danh sách các buổi học của lớp sắp xếp tăng dần theo thời gian bắt đầu
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);

        // Điểm chuyên cần trung bình chung của toàn bộ sinh viên trong lớp học phần (làm tròn 2 chữ số thập phân)
        double classAvgScore = studentSummaries.stream()
                .mapToDouble(s -> s.getTotalScore() != null ? s.getTotalScore() : s.getAverageScore())
                .average()
                .orElse(0.0);
        classAvgScore = Math.round(classAvgScore * 100.0) / 100.0;

        // Bộ đếm nguyên tử dùng để đánh số thứ tự buổi học tuần tự bên trong biểu thức stream
        java.util.concurrent.atomic.AtomicInteger statIndex = new java.util.concurrent.atomic.AtomicInteger(1);
        // Danh sách đối tượng thống kê điểm chuyên cần chi tiết cho từng buổi học của lớp
        List<ClassScoreStatistics.SessionScoreStat> sessionStats = sessions.stream().map(session -> {
            // Danh sách các bản ghi điểm của sinh viên trong buổi học hiện tại
            List<AttendanceScore> sessionScores = scoreRepository.findBySessionId(session.getId());
            // Điểm trung bình của các bản ghi điểm trong buổi học hiện tại
            double sessionAvg = sessionScores.stream()
                    .mapToDouble(AttendanceScore::getScore)
                    .average()
                    .orElse(0.0);
            sessionAvg = Math.round(sessionAvg * 100.0) / 100.0;

            // Đối tượng lưu thông tin thống kê điểm của một buổi học cụ thể
            ClassScoreStatistics.SessionScoreStat stat = new ClassScoreStatistics.SessionScoreStat();
            // Số thứ tự tăng dần của buổi học lấy từ bộ đếm statIndex
            int idx = statIndex.getAndIncrement();
            stat.setSessionNumber((session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                    ? session.getLesson().getLessonOrder()
                    : idx);
            stat.setSessionId(String.valueOf(session.getId()));
            stat.setStartedAt(session.getStartedAt() != null ? session.getStartedAt().toString() : "");
            stat.setAverageScore(sessionAvg);
            stat.setTotalStudents(sessionScores.size());
            return stat;
        }).collect(Collectors.toList());

        // Đối tượng DTO tổng hợp toàn bộ thống kê điểm chuyên cần của lớp học phần để trả về
        ClassScoreStatistics stats = new ClassScoreStatistics();
        stats.setClassGroupId(String.valueOf(course.getId()));
        stats.setClassGroupName(course.getName());
        stats.setCourseName(course.getSubject() != null ? course.getSubject().getName() : "");
        stats.setScoringEnabled(enabled);
        stats.setOverallAverageScore(classAvgScore);
        stats.setSessionStatistics(sessionStats);

        return stats;
    }

    /**
     * Chuyển đổi thực thể cấu hình điểm AttendanceScoreConfig sang đối tượng DTO ScoreConfigResponse
     * để trả dữ liệu về cho tầng giao tiếp API.
     *
     * @param config thực thể cấu hình điểm chuyên cần từ cơ sở dữ liệu
     * @return đối tượng ScoreConfigResponse tương ứng
     * @author baodang96
     */
    private ScoreConfigResponse toConfigResponse(AttendanceScoreConfig config) {
        // Đối tượng DTO phản hồi cấu hình điểm chuyên cần được khởi tạo để gán dữ liệu
        ScoreConfigResponse resp = new ScoreConfigResponse();
        resp.setId(config.getId() != null ? config.getId().toString() : null);
        resp.setClassGroupId(config.getCourse() != null && config.getCourse().getId() != null ? config.getCourse().getId().toString() : null);
        resp.setEnabled(config.getEnabled());
        resp.setDefaultScore(config.getDefaultScore());
        resp.setAbsentPenalty(config.getAbsentPenalty());
        resp.setLatePenalty(config.getLatePenalty());
        return resp;
    }

    /**
     * Chuyển đổi thực thể điểm chuyên cần AttendanceScore sang đối tượng DTO AttendanceScoreResponse,
     * bao gồm thông tin phiên học, thông tin sinh viên, số điểm, lý do và thông tin giảng viên chỉnh sửa thủ công (nếu có).
     *
     * @param score thực thể bản ghi điểm chuyên cần của sinh viên
     * @return đối tượng AttendanceScoreResponse tương ứng
     * @author baodang96
     */
    private AttendanceScoreResponse toScoreResponse(AttendanceScore score) {
        // Đối tượng DTO phản hồi thông tin điểm chuyên cần của một buổi học
        AttendanceScoreResponse resp = new AttendanceScoreResponse();
        resp.setId(score.getId() != null ? score.getId().toString() : null);
        resp.setSessionId(score.getSession() != null && score.getSession().getId() != null ? score.getSession().getId().toString() : null);
        resp.setStudentId(score.getStudent() != null && score.getStudent().getId() != null ? score.getStudent().getId().toString() : null);
        resp.setStudentName(score.getStudent() != null ? score.getStudent().getName() : "");
        resp.setStudentEmail(score.getStudent() != null ? score.getStudent().getEmail() : "");
        resp.setScore(score.getScore());
        resp.setReason(score.getReason());
        resp.setIsManuallyAdjusted(score.getAdjustedBy() != null);
        if (score.getAdjustedBy() != null) {
            resp.setAdjustedByName(score.getAdjustedBy().getName());
        }
        if (score.getSession() != null && score.getSession().getStartedAt() != null) {
            resp.setSessionStartedAt(score.getSession().getStartedAt());
        }
        return resp;
    }
}
