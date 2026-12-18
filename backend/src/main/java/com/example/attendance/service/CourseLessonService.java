package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.dto.ScheduleConflictCheckDtos.LecturerClassCheckItem;
import com.example.attendance.dto.ScheduleConflictCheckDtos.LecturerConflictDto;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.CourseLesson;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.entity.User;
import com.example.attendance.exception.ResourceNotFoundException;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.access.AccessDeniedException;
import com.example.attendance.repository.AttendanceRecordRepository;
import com.example.attendance.repository.ClassSessionRepository;
import com.example.attendance.repository.CourseLessonRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.StudyPeriodRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Service quản lý nghiệp vụ lịch các buổi học (CourseLesson) và danh mục tiết học (StudyPeriod)
 * của lớp học phần, bao gồm kiểm tra khung giờ ca học, khởi tạo/cập nhật lịch học,
 * tra cứu thời khóa biểu theo vai trò người dùng và xác định trạng thái buổi học hiện tại.
 *
 * @author baodang96
 */
@Service
public class CourseLessonService {

    // Hằng số định nghĩa múi giờ chuẩn Việt Nam (Asia/Ho_Chi_Minh) dùng để tính toán thời gian buổi học
    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    // Bộ định dạng thời gian giờ:phút (HH:mm) để hiển thị khung giờ bắt đầu và kết thúc tiết học
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    // Bộ định dạng ngày/tháng/năm (dd/MM/yyyy) để hiển thị ngày diễn ra buổi học trong thông báo
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    // Bản đồ bất biến lưu danh sách 16 tiết học mặc định (Sáng, Chiều, Tối) dùng làm dữ liệu dự phòng khi DB chưa có
    private static final Map<Integer, StudyPeriod> DEFAULT_PERIODS = buildDefaultPeriods();

    // Repository thao tác truy vấn và lưu trữ thực thể buổi học (CourseLesson) trong cơ sở dữ liệu
    private final CourseLessonRepository lessonRepository;

    // Repository thao tác truy vấn danh mục các tiết học (StudyPeriod) trong cơ sở dữ liệu
    private final StudyPeriodRepository studyPeriodRepository;

    // Repository thao tác truy vấn thông tin lớp học phần (Course) trong cơ sở dữ liệu
    private final CourseRepository courseRepository;

    // Repository thao tác truy vấn thông tin các phiên điểm danh QR (ClassSession) gắn với buổi học
    private final ClassSessionRepository sessionRepository;

    // Repository thao tác truy vấn bản ghi điểm danh của sinh viên (AttendanceRecord)
    private final AttendanceRecordRepository attendanceRecordRepository;

    // Repository thao tác truy vấn danh sách đăng ký học phần của sinh viên (StudentEnrollment)
    private final StudentEnrollmentRepository enrollmentRepository;

    // Đối tượng đồng hồ hệ thống dùng để lấy thời gian hiện tại (hỗ trợ thay thế bằng Clock giả lập khi kiểm thử)
    private Clock clock;

    // Bộ nhớ đệm (cache) lưu bản đồ các tiết học đã tải từ cơ sở dữ liệu để tối ưu hiệu năng truy xuất đa luồng
    private volatile Map<Integer, StudyPeriod> cachedPeriods;

    /**
     * Hàm khởi tạo chính được Spring tiêm phụ thuộc (Dependency Injection) tự động.
     * Nhận vào các repository quản lý buổi học, tiết học, lớp học phần, phiên điểm danh,
     * bản ghi điểm danh, đăng ký học phần và tự động cấu hình đồng hồ hệ thống theo múi giờ Việt Nam.
     *
     * @author baodang96
     */
    @Autowired
    public CourseLessonService(CourseLessonRepository lessonRepository,
                               StudyPeriodRepository studyPeriodRepository,
                               CourseRepository courseRepository,
                               ClassSessionRepository sessionRepository,
                               AttendanceRecordRepository attendanceRecordRepository,
                               StudentEnrollmentRepository enrollmentRepository) {
        this(lessonRepository, studyPeriodRepository, courseRepository, sessionRepository,
                attendanceRecordRepository, enrollmentRepository, Clock.system(VN_ZONE));
    }

    /**
     * Hàm khởi tạo đầy đủ tham số bao gồm cả đối tượng Clock tùy chỉnh (hữu ích cho Unit Test).
     * Gán toàn bộ các repository và đối tượng đồng hồ đầu vào cho các thuộc tính thành viên của service.
     *
     * @author baodang96
     */
    public CourseLessonService(CourseLessonRepository lessonRepository,
                               StudyPeriodRepository studyPeriodRepository,
                               CourseRepository courseRepository,
                               ClassSessionRepository sessionRepository,
                               AttendanceRecordRepository attendanceRecordRepository,
                               StudentEnrollmentRepository enrollmentRepository,
                               Clock clock) {
        this.lessonRepository = lessonRepository;
        this.studyPeriodRepository = studyPeriodRepository;
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.clock = clock;
    }

    /**
     * Thiết lập lại đối tượng Clock dùng để xác định thời gian hiện tại trong service.
     * Nếu tham số clock truyền vào khác null thì sử dụng clock đó, ngược lại đặt về đồng hồ hệ thống theo múi giờ Việt Nam.
     *
     * @author baodang96
     */
    public void setClock(Clock clock) {
        this.clock = clock != null ? clock : Clock.system(VN_ZONE);
    }

    /**
     * Lấy mốc thời gian hiện tại (Instant) dựa trên đối tượng Clock đang được cấu hình trong service.
     * Trả về đối tượng Instant phản ánh thời điểm hiện tại.
     *
     * @author baodang96
     */
    public Instant nowInstant() {
        return Instant.now(clock);
    }

    /**
     * Khởi tạo bản đồ mặc định gồm 16 tiết học tiêu chuẩn chia theo 3 ca (Sáng: tiết 1-6, Chiều: tiết 7-12, Tối: tiết 13-16)
     * kèm khung giờ bắt đầu và kết thúc cụ thể của từng tiết.
     * Trả về một Map bất biến ánh xạ từ số thứ tự tiết học sang đối tượng StudyPeriod tương ứng.
     *
     * @author baodang96
     */
    private static Map<Integer, StudyPeriod> buildDefaultPeriods() {
        // Bản đồ tạm giữ thứ tự chèn để đăng ký lần lượt cấu hình của 16 tiết học trong ngày
        Map<Integer, StudyPeriod> map = new LinkedHashMap<>();
        // Sáng
        map.put(1, new StudyPeriod(1, "SANG", LocalTime.of(6, 30), LocalTime.of(7, 20)));
        map.put(2, new StudyPeriod(2, "SANG", LocalTime.of(7, 20), LocalTime.of(8, 10)));
        map.put(3, new StudyPeriod(3, "SANG", LocalTime.of(8, 10), LocalTime.of(9, 0)));
        map.put(4, new StudyPeriod(4, "SANG", LocalTime.of(9, 10), LocalTime.of(10, 0)));
        map.put(5, new StudyPeriod(5, "SANG", LocalTime.of(10, 0), LocalTime.of(10, 50)));
        map.put(6, new StudyPeriod(6, "SANG", LocalTime.of(10, 50), LocalTime.of(11, 40)));
        // Chiều
        map.put(7, new StudyPeriod(7, "CHIEU", LocalTime.of(12, 30), LocalTime.of(13, 20)));
        map.put(8, new StudyPeriod(8, "CHIEU", LocalTime.of(13, 20), LocalTime.of(14, 10)));
        map.put(9, new StudyPeriod(9, "CHIEU", LocalTime.of(14, 10), LocalTime.of(15, 0)));
        map.put(10, new StudyPeriod(10, "CHIEU", LocalTime.of(15, 10), LocalTime.of(16, 0)));
        map.put(11, new StudyPeriod(11, "CHIEU", LocalTime.of(16, 0), LocalTime.of(16, 50)));
        map.put(12, new StudyPeriod(12, "CHIEU", LocalTime.of(16, 50), LocalTime.of(17, 40)));
        // Tối
        map.put(13, new StudyPeriod(13, "TOI", LocalTime.of(18, 0), LocalTime.of(18, 50)));
        map.put(14, new StudyPeriod(14, "TOI", LocalTime.of(18, 50), LocalTime.of(19, 40)));
        map.put(15, new StudyPeriod(15, "TOI", LocalTime.of(19, 50), LocalTime.of(20, 40)));
        map.put(16, new StudyPeriod(16, "TOI", LocalTime.of(20, 40), LocalTime.of(21, 30)));
        return Collections.unmodifiableMap(map);
    }

    /**
     * Lấy bản đồ tra cứu tiết học theo số thứ tự tiết.
     * Kiểm tra bộ nhớ đệm cachedPeriods trước; nếu chưa có hoặc chưa đủ 16 tiết thì truy vấn từ DB,
     * lưu vào cache nếu đủ 16 tiết, hoặc trả về bản đồ tiết học mặc định DEFAULT_PERIODS nếu DB chưa khởi tạo đủ.
     *
     * @author baodang96
     */
    private Map<Integer, StudyPeriod> getPeriodMap() {
        // Biến cục bộ đọc tham chiếu bộ nhớ đệm các tiết học hiện tại để tránh đọc biến volatile nhiều lần
        Map<Integer, StudyPeriod> local = this.cachedPeriods;
        if (local != null && local.size() >= 16) {
            return local;
        }
        // Danh sách các tiết học truy vấn trực tiếp từ cơ sở dữ liệu theo thứ tự số tiết tăng dần
        List<StudyPeriod> fromDb = studyPeriodRepository.findAllByOrderByPeriodNumberAsc();
        if (fromDb != null && fromDb.size() >= 16) {
            // Bản đồ tạm dùng để ánh xạ số thứ tự tiết sang đối tượng StudyPeriod đọc được từ DB
            Map<Integer, StudyPeriod> map = new LinkedHashMap<>();
            // Duyệt qua từng đối tượng tiết học p từ DB để đưa vào bản đồ tra cứu
            for (StudyPeriod p : fromDb) {
                map.put(p.getPeriodNumber(), p);
            }
            this.cachedPeriods = Collections.unmodifiableMap(map);
            return this.cachedPeriods;
        }
        return DEFAULT_PERIODS;
    }

    /**
     * Lấy danh sách toàn bộ các tiết học hiện có theo thứ tự từ tiết 1 đến tiết 16.
     * Trích xuất các giá trị từ bản đồ tiết học getPeriodMap() và trả về dưới dạng danh sách mới.
     *
     * @author baodang96
     */
    @Cacheable(value = CacheNames.STUDY_PERIODS, key = "'all'")
    public List<StudyPeriod> getAllStudyPeriods() {
        return new ArrayList<>(getPeriodMap().values());
    }

    /**
     * Tra cứu thông tin chi tiết của một tiết học dựa trên số thứ tự tiết (periodNumber).
     * Nhận vào số thứ tự tiết cần tìm và trả về đối tượng StudyPeriod tương ứng (hoặc null nếu ngoài phạm vi).
     *
     * @author baodang96
     */
    public StudyPeriod getStudyPeriod(int periodNumber) {
        return getPeriodMap().get(periodNumber);
    }

    /**
     * Kiểm tra hai khoảng tiết học trong cùng một ngày có bị giao nhau hay không
     * (theo cả chỉ số tiết và khung giờ bắt đầu - kết thúc thực tế của StudyPeriod).
     */
    public boolean doPeriodsOverlap(int startA, int endA, int startB, int endB) {
        if (startA <= endB && startB <= endA) {
            return true;
        }
        StudyPeriod spA = getStudyPeriod(startA);
        StudyPeriod epA = getStudyPeriod(endA);
        StudyPeriod spB = getStudyPeriod(startB);
        StudyPeriod epB = getStudyPeriod(endB);
        if (spA != null && epA != null && spB != null && epB != null
                && spA.getStartTime() != null && epA.getEndTime() != null
                && spB.getStartTime() != null && epB.getEndTime() != null) {
            return spA.getStartTime().isBefore(epB.getEndTime())
                    && spB.getStartTime().isBefore(epA.getEndTime());
        }
        return false;
    }

    public String formatPeriodTimeRange(int startPeriod, int endPeriod) {
        StudyPeriod sp = getStudyPeriod(startPeriod);
        StudyPeriod ep = getStudyPeriod(endPeriod);
        if (sp != null && ep != null && sp.getStartTime() != null && ep.getEndTime() != null) {
            return sp.getStartTime().format(TIME_FMT) + " - " + ep.getEndTime().format(TIME_FMT);
        }
        return "";
    }

    @Transactional(readOnly = true)
    public List<CourseLesson> getLessonEntitiesForCourse(Long courseId) {
        if (courseId == null) return Collections.emptyList();
        return lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(courseId);
    }

    @Transactional(readOnly = true)
    public List<CourseLesson> findLessonsByCourseIdsAndDates(Collection<Long> courseIds, Collection<LocalDate> dates) {
        if (courseIds == null || courseIds.isEmpty() || dates == null || dates.isEmpty()) {
            return Collections.emptyList();
        }
        return lessonRepository.findByCourseIdInAndLessonDateIn(courseIds, dates);
    }

    /**
     * Kiểm tra tính hợp lệ của tiết bắt đầu và số tiết học, đảm bảo 1 buổi học chỉ nằm trọn trong 1 ca duy nhất:
     * - Ca Sáng (SANG): Tiết 1..6 (tối đa 6 tiết)
     * - Ca Chiều (CHIEU): Tiết 7..12 (tối đa 6 tiết)
     * - Ca Tối (TOI): Tiết 13..16 (tối đa 4 tiết)
     * Nhận vào tiết bắt đầu (startPeriod), số lượng tiết (numPeriods) và nhãn ngữ cảnh báo lỗi (contextLabel).
     * Ném IllegalArgumentException nếu dữ liệu vi phạm giới hạn tiết hoặc vắt qua nhiều ca học; trả về tiết kết thúc hợp lệ.
     *
     * @author baodang96
     */
    public int validateSingleShiftAndGetEndPeriod(Integer startPeriod, Integer numPeriods, String contextLabel) {
        if (startPeriod == null || startPeriod < 1 || startPeriod > 16) {
            throw new IllegalArgumentException(contextLabel + ": Tiết bắt đầu phải nằm trong khoảng 1 đến 16!");
        }
        if (numPeriods == null || numPeriods < 1) {
            throw new IllegalArgumentException(contextLabel + ": Số tiết học phải lớn hơn hoặc bằng 1!");
        }
        // Số thứ tự tiết kết thúc của buổi học được tính từ tiết bắt đầu cộng với số lượng tiết trừ đi 1
        int endPeriod = startPeriod + numPeriods - 1;
        if (endPeriod > 16) {
            throw new IllegalArgumentException(String.format(
                    "%s: Tiết bắt đầu %d + %d tiết vượt quá Tiết 16 (tiết kết thúc = %d)!",
                    contextLabel, startPeriod, numPeriods, endPeriod));
        }
        // Thông tin cấu hình của tiết bắt đầu dùng để đối chiếu ca học
        StudyPeriod sp = getStudyPeriod(startPeriod);
        // Thông tin cấu hình của tiết kết thúc dùng để kiểm tra xem có cùng ca học với tiết bắt đầu hay không
        StudyPeriod ep = getStudyPeriod(endPeriod);
        if (sp == null || ep == null || !Objects.equals(sp.getShift(), ep.getShift())) {
            throw new IllegalArgumentException(String.format(
                    "%s: Tiết %d–%d bị vắt qua nhiều ca học! Một buổi học chỉ được nằm trong 1 ca duy nhất (Sáng: Tiết 1–6 tối đa 6 tiết, Chiều: Tiết 7–12 tối đa 6 tiết, Tối: Tiết 13–16 tối đa 4 tiết).",
                    contextLabel, startPeriod, endPeriod));
        }
        return endPeriod;
    }

    /**
     * Tính toán mốc thời gian bắt đầu chính xác (Instant) của một buổi học theo múi giờ Việt Nam.
     * Nhận vào đối tượng buổi học (lesson), tra cứu giờ bắt đầu của tiết đầu tiên (mặc định 06:30 nếu không tìm thấy),
     * kết hợp với ngày học của buổi đó và chuyển đổi sang kiểu Instant.
     *
     * @author baodang96
     */
    public Instant getLessonStartInstant(CourseLesson lesson) {
        // Đối tượng tiết học tương ứng với tiết bắt đầu của buổi học
        StudyPeriod start = getStudyPeriod(lesson.getStartPeriod());
        // Giờ bắt đầu thực tế trong ngày của buổi học (dự phòng 06:30 nếu không tìm thấy cấu hình tiết)
        LocalTime startTime = start != null ? start.getStartTime() : LocalTime.of(6, 30);
        return ZonedDateTime.of(lesson.getLessonDate(), startTime, VN_ZONE).toInstant();
    }

    /**
     * Tính toán mốc thời gian kết thúc chính xác (Instant) của một buổi học theo múi giờ Việt Nam.
     * Nhận vào đối tượng buổi học (lesson), tra cứu giờ kết thúc của tiết cuối cùng (mặc định 21:30 nếu không tìm thấy),
     * kết hợp với ngày học của buổi đó và chuyển đổi sang kiểu Instant.
     *
     * @author baodang96
     */
    public Instant getLessonEndInstant(CourseLesson lesson) {
        // Đối tượng tiết học tương ứng với tiết kết thúc của buổi học
        StudyPeriod end = getStudyPeriod(lesson.getEndPeriod());
        // Giờ kết thúc thực tế trong ngày của buổi học (dự phòng 21:30 nếu không tìm thấy cấu hình tiết)
        LocalTime endTime = end != null ? end.getEndTime() : LocalTime.of(21, 30);
        return ZonedDateTime.of(lesson.getLessonDate(), endTime, VN_ZONE).toInstant();
    }

    /**
     * Kiểm tra xem một buổi học đã bắt đầu hoặc đã trôi qua tính đến mốc thời gian now hay chưa.
     * Nhận vào buổi học (lesson) và mốc thời gian đối chiếu (now), trả về true nếu now lớn hơn hoặc bằng giờ bắt đầu buổi học.
     *
     * @author baodang96
     */
    public boolean isLessonStartedOrPassed(CourseLesson lesson, Instant now) {
        return !now.isBefore(getLessonStartInstant(lesson));
    }

    /**
     * Kiểm tra xem một buổi học có đang diễn ra ngay tại mốc thời gian now hay không.
     * Nhận vào buổi học (lesson) và thời điểm kiểm tra (now), tính mốc bắt đầu và kết thúc của buổi học,
     * trả về true nếu now nằm trong đoạn từ thời điểm bắt đầu đến thời điểm kết thúc (bao gồm cả 2 đầu mút).
     *
     * @author baodang96
     */
    public boolean isLessonInProgress(CourseLesson lesson, Instant now) {
        // Mốc thời gian bắt đầu của buổi học cần kiểm tra
        Instant start = getLessonStartInstant(lesson);
        // Mốc thời gian kết thúc của buổi học cần kiểm tra
        Instant end = getLessonEndInstant(lesson);
        return !now.isBefore(start) && !now.isAfter(end);
    }

    /**
     * Kiểm tra xem một phiên điểm danh QR đã hết hạn có đủ điều kiện mở lại (reopen) trong phạm vi buổi học hay không.
     * Nhận vào phiên điểm danh (session) và thời điểm hiện tại (now). Phiên chỉ được mở lại khi đang ở trạng thái EXPIRED,
     * chưa từng mở lại trước đó, chưa quá 1 giờ kể từ lúc bắt đầu/hết hạn gốc, và chưa vượt quá giờ kết thúc của buổi học gắn kèm.
     *
     * @author baodang96
     */
    public boolean canSessionReopenWithinLesson(ClassSession session, Instant now) {
        if (session == null || session.getStatus() != SessionStatus.EXPIRED || session.getReopenedAt() != null) {
            return false;
        }
        // Mốc thời gian tham chiếu lúc khởi tạo phiên (ưu tiên startedAt, nếu trống thì lấy originalExpiredAt) để giới hạn 1 giờ mở lại
        Instant createdRef = session.getStartedAt() != null ? session.getStartedAt() : session.getOriginalExpiredAt();
        if (createdRef == null || !now.isBefore(createdRef.plus(1, ChronoUnit.HOURS))) {
            return false;
        }
        if (session.getLesson() != null) {
            // Mốc thời gian kết thúc của buổi học gắn với phiên điểm danh để đảm bảo không mở lại sau khi buổi học đã kết thúc
            Instant lessonEnd = getLessonEndInstant(session.getLesson());
            return !now.isAfter(lessonEnd);
        }
        return true;
    }

    /**
     * Tìm kiếm buổi học đang diễn ra ngay tại thời điểm hiện tại (now) của một lớp học phần.
     * Nhận vào mã lớp học phần (courseId) và thời điểm kiểm tra (now), lọc danh sách các buổi học diễn ra trong ngày hôm nay
     * theo múi giờ Việt Nam và trả về Optional chứa buổi học đầu tiên đang trong khung giờ học.
     *
     * @author baodang96
     */
    public Optional<CourseLesson> findActiveLessonForCourse(Long courseId, Instant now) {
        // Ngày hiện tại theo múi giờ Việt Nam dùng để truy vấn các buổi học diễn ra trong ngày
        LocalDate today = now.atZone(VN_ZONE).toLocalDate();
        // Danh sách các buổi học của lớp học phần diễn ra trong ngày hôm nay, sắp xếp theo tiết bắt đầu tăng dần
        List<CourseLesson> todayLessons = lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(courseId, today);
        return todayLessons.stream()
                .filter(l -> isLessonInProgress(l, now))
                .findFirst();
    }

    /**
     * Tìm kiếm buổi học sắp tới gần nhất trong tương lai (sau thời điểm now) của một lớp học phần.
     * Nhận vào mã lớp học phần (courseId) và thời điểm hiện tại (now), duyệt qua toàn bộ danh sách buổi học đã sắp xếp tăng dần
     * theo ngày học và tiết bắt đầu, trả về Optional chứa buổi học đầu tiên có giờ bắt đầu sau thời điểm now.
     *
     * @author baodang96
     */
    public Optional<CourseLesson> findNextUpcomingLesson(Long courseId, Instant now) {
        // Danh sách toàn bộ các buổi học của lớp học phần được sắp xếp theo ngày học và tiết bắt đầu tăng dần
        List<CourseLesson> all = lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(courseId);
        return all.stream()
                .filter(l -> getLessonStartInstant(l).isAfter(now))
                .findFirst();
    }

    /**
     * Định dạng thông tin khung thời gian của một buổi học thành chuỗi văn bản dễ đọc phục vụ hiển thị thông báo.
     * Nhận vào đối tượng buổi học (lesson), ghép thứ tự buổi, ngày học, khoảng tiết và khung giờ bắt đầu - kết thúc,
     * trả về chuỗi định dạng dạng "Buổi X - Ngày dd/MM/yyyy, Tiết A-B (HH:mm - HH:mm)".
     *
     * @author baodang96
     */
    public String formatLessonWindow(CourseLesson lesson) {
        // Thông tin tiết bắt đầu dùng để lấy giờ bắt đầu hiển thị
        StudyPeriod sp = getStudyPeriod(lesson.getStartPeriod());
        // Thông tin tiết kết thúc dùng để lấy giờ kết thúc hiển thị
        StudyPeriod ep = getStudyPeriod(lesson.getEndPeriod());
        // Chuỗi ghép khung giờ bắt đầu - kết thúc theo định dạng HH:mm (hoặc chuỗi rỗng nếu thiếu thông tin tiết)
        String timeStr = (sp != null && ep != null)
                ? sp.getStartTime().format(TIME_FMT) + " - " + ep.getEndTime().format(TIME_FMT)
                : "";
        return String.format("Buổi %d - Ngày %s, Tiết %d-%d (%s)",
                lesson.getLessonOrder(),
                lesson.getLessonDate().format(DATE_FMT),
                lesson.getStartPeriod(),
                lesson.getEndPeriod(),
                timeStr);
    }

    /**
     * Kiểm tra tính hợp lệ (validate) và lưu danh sách các buổi học cho lớp học phần mới được khởi tạo.
     * Nhận vào thực thể lớp học phần (course) và danh sách DTO buổi học (lessonDtos):
     * kiểm tra khớp tổng số buổi và tổng số tiết của lớp, kiểm tra từng buổi chỉ thuộc 1 ca học,
     * sắp xếp tăng dần theo ngày học và tiết bắt đầu, kiểm tra trùng lặp tiết trong cùng ngày,
     * đánh số thứ tự từ Buổi 1..N và lưu toàn bộ vào DB. Trả về danh sách thực thể CourseLesson đã lưu.
     *
     * @author baodang96
     */
    /**
     * Kiểm tra tính hợp lệ của danh sách buổi học (không ghi DB) và trả về danh sách đã chuẩn hóa endPeriod, sắp xếp theo thời gian.
     */
    public List<CourseLessonDto> validateLessonDtos(int expectedSessions, int expectedPeriods, List<CourseLessonDto> lessonDtos) {
        if (lessonDtos == null || lessonDtos.isEmpty()) {
            throw new IllegalArgumentException("Danh sách lịch các buổi học không được để trống!");
        }
        if (lessonDtos.size() != expectedSessions) {
            throw new IllegalArgumentException(String.format(
                    "Số lượng buổi học trong file (%d buổi) không khớp với Tổng số buổi học của lớp (%d buổi)!",
                    lessonDtos.size(), expectedSessions));
        }

        int sumPeriods = 0;
        List<CourseLessonDto> sorted = new ArrayList<>(lessonDtos);
        for (int i = 0; i < sorted.size(); i++) {
            CourseLessonDto dto = sorted.get(i);
            int rowNum = i + 1;
            if (dto == null || dto.getLessonDate() == null) {
                throw new IllegalArgumentException("Dòng " + rowNum + ": Ngày học không được để trống!");
            }
            int startPeriod = dto.getStartPeriod() != null ? dto.getStartPeriod() : 0;
            int numPeriods = dto.getNumPeriods() != null ? dto.getNumPeriods() : 0;
            int endPeriod = validateSingleShiftAndGetEndPeriod(
                    startPeriod,
                    numPeriods,
                    "Dòng " + rowNum + " (Ngày " + dto.getLessonDate().format(DATE_FMT) + ")"
            );
            dto.setEndPeriod(endPeriod);
            sumPeriods += numPeriods;
        }

        if (sumPeriods != expectedPeriods) {
            throw new IllegalArgumentException(String.format(
                    "Tổng số tiết học trong lịch (%d tiết) không khớp với Tổng số tiết học của lớp (%d tiết)!",
                    sumPeriods, expectedPeriods));
        }

        sorted.sort(Comparator.comparing(CourseLessonDto::getLessonDate)
                .thenComparing(CourseLessonDto::getStartPeriod));

        for (int i = 1; i < sorted.size(); i++) {
            CourseLessonDto prev = sorted.get(i - 1);
            CourseLessonDto curr = sorted.get(i);
            if (prev.getLessonDate().equals(curr.getLessonDate()) && curr.getStartPeriod() <= prev.getEndPeriod()) {
                throw new IllegalArgumentException(String.format(
                        "Lịch học bị trùng khung giờ trong ngày %s: Tiết %d-%d giao với Tiết %d-%d!",
                        curr.getLessonDate().format(DATE_FMT),
                        prev.getStartPeriod(), prev.getEndPeriod(),
                        curr.getStartPeriod(), curr.getEndPeriod()));
            }
        }
        return sorted;
    }

    @Transactional
    @CacheEvict(value = CacheNames.COURSE_LESSONS, key = "#course.id", condition = "#course != null && #course.id != null")
    public List<CourseLesson> createLessonsForCourse(Course course, List<CourseLessonDto> lessonDtos) {
        List<CourseLessonDto> sorted = validateLessonDtos(
                course.getTotalSessions(),
                course.getTotalPeriods(),
                lessonDtos
        );

        validateLecturerScheduleConflicts(course.getLecturer(), sorted, course.getId());

        // Danh sách các thực thể CourseLesson hoàn chỉnh chuẩn bị lưu xuống cơ sở dữ liệu
        List<CourseLesson> entities = new ArrayList<>();
        // Duyệt qua danh sách DTO đã sắp xếp theo chỉ số i để khởi tạo thực thể kèm số thứ tự Buổi 1..N
        for (int i = 0; i < sorted.size(); i++) {
            // Đối tượng DTO buổi học đã được kiểm tra và sắp xếp tại vị trí i
            CourseLessonDto dto = sorted.get(i);
            // Thực thể buổi học mới khởi tạo với số thứ tự buổi bằng i + 1
            CourseLesson entity = new CourseLesson(course, i + 1, dto.getLessonDate(), dto.getNumPeriods(), dto.getStartPeriod());
            entities.add(entity);
        }

        return lessonRepository.saveAll(entities);
    }

    /**
     * Kiểm tra giảng viên có bị trùng lịch dạy với các lớp học phần khác trong CSDL hay không.
     */
    @Transactional(readOnly = true)
    public void validateLecturerScheduleConflicts(User lecturer, List<CourseLessonDto> normalizedLessons, Long excludeCourseId) {
        if (lecturer == null || lecturer.getId() == null || normalizedLessons == null || normalizedLessons.isEmpty()) {
            return;
        }
        Set<LocalDate> dates = normalizedLessons.stream()
                .map(CourseLessonDto::getLessonDate)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (dates.isEmpty()) {
            return;
        }
        List<CourseLesson> existing = lessonRepository.findActiveByLecturerIdInAndLessonDateIn(
                List.of(lecturer.getId()), dates);
        Map<LocalDate, List<CourseLesson>> byDate = existing.stream()
                .filter(l -> excludeCourseId == null || l.getCourse() == null || !Objects.equals(l.getCourse().getId(), excludeCourseId))
                .collect(Collectors.groupingBy(CourseLesson::getLessonDate));

        String lecName = lecturer.getName() != null ? lecturer.getName() : "Giảng viên";
        for (CourseLessonDto dto : normalizedLessons) {
            if (dto == null || dto.getLessonDate() == null || dto.getStartPeriod() == null || dto.getNumPeriods() == null) {
                continue;
            }
            int start = dto.getStartPeriod();
            int end = dto.getEndPeriod() != null ? dto.getEndPeriod() : (start + dto.getNumPeriods() - 1);
            List<CourseLesson> dayLessons = byDate.getOrDefault(dto.getLessonDate(), Collections.emptyList());
            for (CourseLesson other : dayLessons) {
                if (doPeriodsOverlap(start, end, other.getStartPeriod(), other.getEndPeriod())) {
                    String otherCourseName = other.getCourse() != null ? other.getCourse().getName() : "";
                    String otherSubjectName = (other.getCourse() != null && other.getCourse().getSubject() != null
                            && other.getCourse().getSubject().getName() != null)
                            ? other.getCourse().getSubject().getName() : "";
                    String courseLabel = !otherSubjectName.isBlank() ? otherCourseName + " - " + otherSubjectName : otherCourseName;
                    throw new IllegalArgumentException(String.format(
                            "Giảng viên %s bị trùng lịch dạy ngày %s: Tiết %d-%d (%s) giao với Tiết %d-%d (%s) của lớp %s!",
                            lecName,
                            dto.getLessonDate().format(DATE_FMT),
                            start, end, formatPeriodTimeRange(start, end),
                            other.getStartPeriod(), other.getEndPeriod(), formatPeriodTimeRange(other.getStartPeriod(), other.getEndPeriod()),
                            courseLabel));
                }
            }
        }
    }

    private record BatchLecturerSlot(
            int itemIndex,
            String rowKey,
            String className,
            int lessonIndex,
            LocalDate date,
            int startPeriod,
            int endPeriod
    ) {}

    /**
     * Kiểm tra trùng lịch dạy của giảng viên cho một danh sách các lớp (kiểm tra cả DB và chéo giữa các lớp trong lô).
     */
    @Transactional(readOnly = true)
    public List<LecturerConflictDto> checkLecturerConflictsForBatch(
            List<LecturerClassCheckItem> items,
            Map<Long, String> lecturerNames,
            boolean flagBothOnBatchConflict) {
        if (items == null || items.isEmpty()) {
            return Collections.emptyList();
        }

        Set<Long> lecturerIds = new HashSet<>();
        Set<LocalDate> allDates = new HashSet<>();
        for (LecturerClassCheckItem item : items) {
            if (item == null || item.getLecturerId() == null || item.getLessons() == null) continue;
            lecturerIds.add(item.getLecturerId());
            for (CourseLessonDto l : item.getLessons()) {
                if (l != null && l.getLessonDate() != null) {
                    allDates.add(l.getLessonDate());
                }
            }
        }

        Map<Long, Map<LocalDate, List<CourseLesson>>> dbLessonsByLecturerAndDate = new HashMap<>();
        if (!lecturerIds.isEmpty() && !allDates.isEmpty()) {
            List<CourseLesson> dbLessons = lessonRepository.findActiveByLecturerIdInAndLessonDateIn(lecturerIds, allDates);
            for (CourseLesson l : dbLessons) {
                if (l.getCourse() == null || l.getCourse().getLecturer() == null || l.getCourse().getLecturer().getId() == null) {
                    continue;
                }
                Long lecId = l.getCourse().getLecturer().getId();
                dbLessonsByLecturerAndDate
                        .computeIfAbsent(lecId, k -> new HashMap<>())
                        .computeIfAbsent(l.getLessonDate(), k -> new ArrayList<>())
                        .add(l);
            }
        }

        List<LecturerConflictDto> conflicts = new ArrayList<>();
        Map<Long, Map<LocalDate, List<BatchLecturerSlot>>> batchSlotsByLecturerAndDate = new HashMap<>();

        for (int itemIdx = 0; itemIdx < items.size(); itemIdx++) {
            LecturerClassCheckItem item = items.get(itemIdx);
            if (item == null || item.getLecturerId() == null || item.getLessons() == null) continue;

            Long lecId = item.getLecturerId();
            String lecName = lecturerNames != null && lecturerNames.get(lecId) != null
                    ? lecturerNames.get(lecId)
                    : "Giảng viên #" + lecId;
            String itemRowKey = item.getRowKey() != null ? item.getRowKey() : String.valueOf(itemIdx);
            String itemClassName = item.getClassName() != null && !item.getClassName().isBlank()
                    ? item.getClassName().trim()
                    : ("Lớp #" + (itemIdx + 1));

            for (int lessonIdx = 0; lessonIdx < item.getLessons().size(); lessonIdx++) {
                CourseLessonDto dto = item.getLessons().get(lessonIdx);
                if (dto == null || dto.getLessonDate() == null || dto.getStartPeriod() == null || dto.getNumPeriods() == null) {
                    continue;
                }
                int start = dto.getStartPeriod();
                int num = dto.getNumPeriods();
                if (start < 1 || start > 16 || num < 1) continue;
                int end = dto.getEndPeriod() != null ? dto.getEndPeriod() : (start + num - 1);
                if (end > 16) continue;

                LocalDate date = dto.getLessonDate();

                // 1. Kiểm tra với lịch hiện có trong DB
                List<CourseLesson> dbDayLessons = dbLessonsByLecturerAndDate
                        .getOrDefault(lecId, Collections.emptyMap())
                        .getOrDefault(date, Collections.emptyList());
                for (CourseLesson other : dbDayLessons) {
                    if (item.getExcludeCourseId() != null && other.getCourse() != null
                            && Objects.equals(other.getCourse().getId(), item.getExcludeCourseId())) {
                        continue;
                    }
                    if (doPeriodsOverlap(start, end, other.getStartPeriod(), other.getEndPeriod())) {
                        String otherCourseName = other.getCourse() != null ? other.getCourse().getName() : "";
                        String otherSubjectName = (other.getCourse() != null && other.getCourse().getSubject() != null
                                && other.getCourse().getSubject().getName() != null)
                                ? other.getCourse().getSubject().getName() : "";
                        String courseLabel = !otherSubjectName.isBlank() ? otherCourseName + " - " + otherSubjectName : otherCourseName;

                        LecturerConflictDto conflict = new LecturerConflictDto();
                        conflict.setRowKey(itemRowKey);
                        conflict.setLessonIndex(lessonIdx);
                        conflict.setLessonDate(date);
                        conflict.setStartPeriod(start);
                        conflict.setEndPeriod(end);
                        conflict.setLecturerId(lecId);
                        conflict.setLecturerName(lecName);
                        conflict.setConflictCourseName(otherCourseName);
                        conflict.setConflictSubjectName(otherSubjectName);
                        conflict.setConflictStartPeriod(other.getStartPeriod());
                        conflict.setConflictEndPeriod(other.getEndPeriod());
                        conflict.setConflictSource("DB");
                        conflict.setMessage(String.format(
                                "Giảng viên %s bị trùng lịch dạy ngày %s: Tiết %d-%d (%s) giao với Tiết %d-%d (%s) của lớp %s!",
                                lecName,
                                date.format(DATE_FMT),
                                start, end, formatPeriodTimeRange(start, end),
                                other.getStartPeriod(), other.getEndPeriod(), formatPeriodTimeRange(other.getStartPeriod(), other.getEndPeriod()),
                                courseLabel));
                        conflicts.add(conflict);
                    }
                }

                // 2. Kiểm tra chéo với các lớp khác trong cùng lô
                List<BatchLecturerSlot> peerSlots = batchSlotsByLecturerAndDate
                        .getOrDefault(lecId, Collections.emptyMap())
                        .getOrDefault(date, Collections.emptyList());
                for (BatchLecturerSlot peer : peerSlots) {
                    if (peer.itemIndex() == itemIdx) continue;
                    if (doPeriodsOverlap(start, end, peer.startPeriod(), peer.endPeriod())) {
                        LecturerConflictDto conflict = new LecturerConflictDto();
                        conflict.setRowKey(itemRowKey);
                        conflict.setLessonIndex(lessonIdx);
                        conflict.setLessonDate(date);
                        conflict.setStartPeriod(start);
                        conflict.setEndPeriod(end);
                        conflict.setLecturerId(lecId);
                        conflict.setLecturerName(lecName);
                        conflict.setConflictCourseName(peer.className());
                        conflict.setConflictSubjectName("");
                        conflict.setConflictStartPeriod(peer.startPeriod());
                        conflict.setConflictEndPeriod(peer.endPeriod());
                        conflict.setConflictSource("BATCH");
                        conflict.setMessage(String.format(
                                "Giảng viên %s bị trùng lịch dạy ngày %s: Tiết %d-%d (%s) giao với Tiết %d-%d (%s) của lớp %s trong danh sách!",
                                lecName,
                                date.format(DATE_FMT),
                                start, end, formatPeriodTimeRange(start, end),
                                peer.startPeriod(), peer.endPeriod(), formatPeriodTimeRange(peer.startPeriod(), peer.endPeriod()),
                                peer.className()));
                        conflicts.add(conflict);

                        if (flagBothOnBatchConflict) {
                            LecturerConflictDto mirror = new LecturerConflictDto();
                            mirror.setRowKey(peer.rowKey());
                            mirror.setLessonIndex(peer.lessonIndex());
                            mirror.setLessonDate(date);
                            mirror.setStartPeriod(peer.startPeriod());
                            mirror.setEndPeriod(peer.endPeriod());
                            mirror.setLecturerId(lecId);
                            mirror.setLecturerName(lecName);
                            mirror.setConflictCourseName(itemClassName);
                            mirror.setConflictSubjectName("");
                            mirror.setConflictStartPeriod(start);
                            mirror.setConflictEndPeriod(end);
                            mirror.setConflictSource("BATCH");
                            mirror.setMessage(String.format(
                                    "Giảng viên %s bị trùng lịch dạy ngày %s: Tiết %d-%d (%s) giao với Tiết %d-%d (%s) của lớp %s trong danh sách!",
                                    lecName,
                                    date.format(DATE_FMT),
                                    peer.startPeriod(), peer.endPeriod(), formatPeriodTimeRange(peer.startPeriod(), peer.endPeriod()),
                                    start, end, formatPeriodTimeRange(start, end),
                                    itemClassName));
                            conflicts.add(mirror);
                        }
                    }
                }

                batchSlotsByLecturerAndDate
                        .computeIfAbsent(lecId, k -> new HashMap<>())
                        .computeIfAbsent(date, k -> new ArrayList<>())
                        .add(new BatchLecturerSlot(itemIdx, itemRowKey, itemClassName, lessonIdx, date, start, end));
            }
        }

        return conflicts;
    }

    /**
     * Cho phép quản trị viên chỉnh sửa Ngày học (newDate) và Tiết bắt đầu (newStartPeriod) của một buổi học cụ thể.
     * Nhận vào mã lớp học phần (courseId), mã buổi học (lessonId), ngày học mới và tiết bắt đầu mới:
     * - Khóa không cho chỉnh sửa mọi buổi học đã diễn ra hoặc đã có phiên điểm danh QR, hoặc khi lớp đã kết thúc.
     * - Kiểm tra ràng buộc 1 ca học duy nhất, thời gian mới phải nằm ở tương lai và không trùng giờ với buổi khác của lớp.
     * - Tự động sắp xếp lại toàn bộ buổi học theo thời gian tăng dần và cập nhật lại số thứ tự Buổi 1..N (dùng số âm tạm để tránh xung đột unique constraint).
     * Trả về danh sách toàn bộ DTO buổi học của lớp sau khi cập nhật.
     *
     * @author baodang96
     */
    @Transactional
    @CacheEvict(value = CacheNames.COURSE_LESSONS, key = "#courseId", condition = "#courseId != null")
    public List<CourseLessonDto> updateLessonSchedule(Long courseId, Long lessonId, LocalDate newDate, Integer newStartPeriod) {
        // Thực thể lớp học phần truy vấn theo courseId (ném ngoại lệ nếu không tồn tại)
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        // Thực thể buổi học mục tiêu cần chỉnh sửa lịch được truy vấn theo lessonId
        CourseLesson target = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy buổi học: " + lessonId));

        if (!target.getCourse().getId().equals(course.getId())) {
            throw new IllegalArgumentException("Buổi học không thuộc lớp học phần này!");
        }

        if (!course.calculateIsActive()) {
            throw new IllegalStateException("Lớp học phần đã kết thúc, không thể chỉnh sửa lịch buổi học!");
        }

        // Mốc thời gian hiện tại dùng để kiểm tra buổi học cũ đã diễn ra chưa và giờ học mới có nằm ở tương lai không
        Instant now = nowInstant();
        if (isLessonStartedOrPassed(target, now) || sessionRepository.existsByLessonId(target.getId())) {
            throw new IllegalStateException("Buổi học này đã diễn ra nên bị khóa, không thể chỉnh sửa thời gian!");
        }

        if (newDate == null) {
            throw new IllegalArgumentException("Ngày học mới không được để trống!");
        }
        // Tiết kết thúc mới của buổi học sau khi kiểm tra tính hợp lệ cùng ca học với tiết bắt đầu mới
        int newEndPeriod = validateSingleShiftAndGetEndPeriod(
                newStartPeriod,
                target.getNumPeriods(),
                "Buổi " + target.getLessonOrder()
        );

        // Cấu hình tiết bắt đầu mới dùng để lấy giờ bắt đầu thực tế trong ngày
        StudyPeriod newSp = getStudyPeriod(newStartPeriod);
        // Mốc thời gian bắt đầu mới (Instant) của buổi học dùng để kiểm tra điều kiện phải nằm sau thời điểm hiện tại
        Instant newStartInstant = ZonedDateTime.of(newDate, newSp.getStartTime(), VN_ZONE).toInstant();
        if (!newStartInstant.isAfter(now)) {
            throw new IllegalArgumentException("Thời gian mới của buổi học phải nằm ở tương lai (sau thời điểm hiện tại)!");
        }

        // Danh sách toàn bộ các buổi học của lớp học phần dùng để kiểm tra trùng khung giờ và đánh lại số thứ tự buổi
        List<CourseLesson> allLessons = lessonRepository.findByCourseIdOrderByLessonOrderAsc(courseId);
        // Duyệt qua từng buổi học khác trong cùng lớp để phát hiện xung đột tiết học nếu cùng ngày newDate
        for (CourseLesson other : allLessons) {
            if (other.getId().equals(target.getId())) continue;
            if (other.getLessonDate().equals(newDate)) {
                // Cờ đánh dấu khoảng tiết mới có bị giao cắt với khoảng tiết của buổi học other trong cùng ngày hay không
                boolean overlaps = doPeriodsOverlap(newStartPeriod, newEndPeriod, other.getStartPeriod(), other.getEndPeriod());
                if (overlaps) {
                    throw new IllegalArgumentException(String.format(
                            "Khung giờ mới (Ngày %s, Tiết %d-%d) bị trùng với Buổi %d (Tiết %d-%d)!",
                            newDate.format(DATE_FMT), newStartPeriod, newEndPeriod,
                            other.getLessonOrder(), other.getStartPeriod(), other.getEndPeriod()));
                }
            }
        }

        // Kiểm tra trùng lịch giảng dạy của giảng viên phụ trách với các lớp học phần khác trong cùng ngày
        if (course.getLecturer() != null && course.getLecturer().getId() != null) {
            List<CourseLesson> lecturerDayLessons =
                    lessonRepository.findActiveByLecturerIdAndLessonDate(course.getLecturer().getId(), newDate);
            for (CourseLesson other : lecturerDayLessons) {
                if (Objects.equals(other.getId(), target.getId())) continue;
                if (other.getCourse() != null && Objects.equals(other.getCourse().getId(), course.getId())) continue;
                if (doPeriodsOverlap(newStartPeriod, newEndPeriod, other.getStartPeriod(), other.getEndPeriod())) {
                    String lecName = course.getLecturer().getName() != null ? course.getLecturer().getName() : "Giảng viên";
                    String otherCourseName = other.getCourse() != null ? other.getCourse().getName() : "";
                    String otherSubjectName = (other.getCourse() != null && other.getCourse().getSubject() != null
                            && other.getCourse().getSubject().getName() != null)
                            ? other.getCourse().getSubject().getName() : "";
                    String courseLabel = !otherSubjectName.isBlank() ? otherCourseName + " - " + otherSubjectName : otherCourseName;
                    throw new IllegalArgumentException(String.format(
                            "Giảng viên %s bị trùng lịch dạy ngày %s: Tiết %d-%d (%s) giao với Tiết %d-%d (%s) của lớp %s!",
                            lecName,
                            newDate.format(DATE_FMT),
                            newStartPeriod, newEndPeriod, formatPeriodTimeRange(newStartPeriod, newEndPeriod),
                            other.getStartPeriod(), other.getEndPeriod(), formatPeriodTimeRange(other.getStartPeriod(), other.getEndPeriod()),
                            courseLabel));
                }
            }
        }

        target.setLessonDate(newDate);
        target.setStartPeriod(newStartPeriod);
        target.setEndPeriod(newEndPeriod);

        // Sắp xếp lại theo thời gian diễn ra tăng dần (buổi diễn ra trước lấy tên trước)
        allLessons.sort(Comparator.comparing(CourseLesson::getLessonDate)
                .thenComparing(CourseLesson::getStartPeriod));

        // Chỉ cập nhật những buổi thực sự thay đổi thứ tự hoặc chính buổi vừa sửa (tránh đổi updatedAt của buổi cũ đã khóa)
        // Danh sách các buổi học bị thay đổi số thứ tự lessonOrder sau khi sắp xếp lại thời gian
        List<CourseLesson> changedOrder = new ArrayList<>();
        // Duyệt qua danh sách tất cả buổi học sau khi sắp xếp để lọc ra những buổi có thứ tự hiện tại khác thứ tự mới
        for (int i = 0; i < allLessons.size(); i++) {
            // Thực thể buổi học tại vị trí i sau khi sắp xếp lại theo thời gian
            CourseLesson l = allLessons.get(i);
            // Số thứ tự buổi mong muốn mới (bắt đầu từ 1) tương ứng với vị trí sau sắp xếp
            int desiredOrder = i + 1;
            if (!Objects.equals(l.getLessonOrder(), desiredOrder)) {
                changedOrder.add(l);
            }
        }

        if (!changedOrder.isEmpty()) {
            // Tạm gán số thứ tự âm cho các buổi bị đổi chỗ để tránh vi phạm ràng buộc duy nhất (unique constraint) khi flush DB
            for (int i = 0; i < changedOrder.size(); i++) {
                changedOrder.get(i).setLessonOrder(-(i + 1));
            }
            lessonRepository.saveAll(changedOrder);
            lessonRepository.flush();

            // Duyệt lại toàn bộ danh sách để gán chính thức số thứ tự dương chuẩn (1..N) cho các buổi đã thay đổi
            for (int i = 0; i < allLessons.size(); i++) {
                // Thực thể buổi học tại vị trí i trong danh sách đã sắp xếp
                CourseLesson l = allLessons.get(i);
                // Số thứ tự buổi chuẩn mới tương ứng với vị trí i + 1
                int desiredOrder = i + 1;
                if (!Objects.equals(l.getLessonOrder(), desiredOrder)) {
                    l.setLessonOrder(desiredOrder);
                }
            }
            lessonRepository.saveAll(changedOrder);
        }
        lessonRepository.save(target);
        lessonRepository.flush();

        return getLessonsForCourse(courseId);
    }

    /**
     * Cho phép quản trị viên xóa lẻ một buổi học chưa diễn ra và chưa có phiên điểm danh QR của lớp học phần.
     * Tự động đánh lại thứ tự lessonOrder 1..N cho các buổi còn lại và cập nhật lại totalSessions, totalPeriods của lớp học phần.
     */
    @Transactional
    @CacheEvict(value = CacheNames.COURSE_LESSONS, key = "#courseId", condition = "#courseId != null")
    public List<CourseLessonDto> deleteLesson(Long courseId, Long lessonId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        CourseLesson target = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy buổi học: " + lessonId));

        if (!target.getCourse().getId().equals(course.getId())) {
            throw new IllegalArgumentException("Buổi học không thuộc lớp học phần này!");
        }

        if (!course.calculateIsActive()) {
            throw new IllegalStateException("Lớp học phần đã kết thúc, không thể xóa buổi học!");
        }

        Instant now = nowInstant();
        if (isLessonStartedOrPassed(target, now) || sessionRepository.existsByLessonId(target.getId())) {
            throw new IllegalStateException("Buổi học này đã diễn ra hoặc đã có phiên điểm danh, không thể xóa!");
        }

        lessonRepository.delete(target);
        lessonRepository.flush();

        List<CourseLesson> remaining = lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(courseId);

        List<CourseLesson> changedOrder = new ArrayList<>();
        for (int i = 0; i < remaining.size(); i++) {
            CourseLesson l = remaining.get(i);
            int desiredOrder = i + 1;
            if (!Objects.equals(l.getLessonOrder(), desiredOrder)) {
                changedOrder.add(l);
            }
        }

        if (!changedOrder.isEmpty()) {
            for (int i = 0; i < changedOrder.size(); i++) {
                changedOrder.get(i).setLessonOrder(-(i + 1));
            }
            lessonRepository.saveAll(changedOrder);
            lessonRepository.flush();

            for (int i = 0; i < remaining.size(); i++) {
                CourseLesson l = remaining.get(i);
                int desiredOrder = i + 1;
                if (!Objects.equals(l.getLessonOrder(), desiredOrder)) {
                    l.setLessonOrder(desiredOrder);
                }
            }
            lessonRepository.saveAll(changedOrder);
            lessonRepository.flush();
        }

        if (!remaining.isEmpty()) {
            int newTotalSessions = remaining.size();
            int newTotalPeriods = remaining.stream()
                    .mapToInt(l -> l.getNumPeriods() != null ? l.getNumPeriods() : 0)
                    .sum();
            course.setTotalSessions(newTotalSessions);
            if (newTotalPeriods > 0) {
                course.setTotalPeriods(newTotalPeriods);
            }
            courseRepository.save(course);
        }

        return getLessonsForCourse(courseId);
    }

    /**
     * Lấy danh sách toàn bộ các buổi học của một lớp học phần dưới dạng DTO kèm thông tin phiên điểm danh và sĩ số.
     * Nhận vào mã lớp học phần (courseId), truy vấn danh sách buổi học, danh sách phiên QR của lớp, tổng số sinh viên đăng ký,
     * sau đó ánh xạ từng buổi học sang CourseLessonDto theo thời điểm hiện tại.
     *
     * @author baodang96
     */
    @Transactional(readOnly = true)
    @Cacheable(value = CacheNames.COURSE_LESSONS, key = "#courseId", condition = "#courseId != null")
    public List<CourseLessonDto> getLessonsForCourse(Long courseId) {
        // Danh sách các buổi học của lớp được sắp xếp tăng dần theo thứ tự buổi
        List<CourseLesson> lessons = lessonRepository.findByCourseIdOrderByLessonOrderAsc(courseId);
        // Danh sách tất cả các phiên điểm danh QR đã được tạo thuộc lớp học phần này
        List<ClassSession> sessions = sessionRepository.findByCourseId(courseId);
        // Bản đồ ánh xạ từ ID buổi học sang phiên điểm danh ClassSession tương ứng để tra cứu nhanh
        Map<Long, ClassSession> lessonSessionMap = sessions.stream()
                .filter(s -> s.getLesson() != null && s.getLesson().getId() != null)
                .collect(Collectors.toMap(s -> s.getLesson().getId(), s -> s, (a, b) -> a));

        // Tổng số sinh viên đã đăng ký vào lớp học phần này
        long enrolledCount = enrollmentRepository.countByCourseId(courseId);
        // Mốc thời gian hiện tại dùng để tính toán trạng thái từng buổi học
        Instant now = nowInstant();

        return lessons.stream()
                .map(l -> toDto(l, lessonSessionMap.get(l.getId()), enrolledCount, now))
                .collect(Collectors.toList());
    }

    /**
     * Truy vấn lịch học (thời khóa biểu) dành cho người dùng dựa theo vai trò (ADMIN, LECTURER, STUDENT),
     * khoảng ngày lọc (fromDate, toDate) và bộ lọc mã lớp học phần tùy chọn (courseIdFilter).
     * Kiểm tra phân quyền truy cập lớp học phần, tải danh sách buổi học, phiên điểm danh, sĩ số từng lớp,
     * và nếu người dùng là sinh viên thì đính kèm thêm trạng thái điểm danh cá nhân trên từng buổi học.
     * Trả về danh sách CourseLessonDto đã sắp xếp theo ngày học và tiết bắt đầu.
     *
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<CourseLessonDto> getScheduleForUser(Long userId, String role, LocalDate fromDate, LocalDate toDate, Long courseIdFilter) {
        // Chuỗi vai trò đã được chuẩn hóa sang chữ in hoa để kiểm tra phân quyền an toàn
        String normalizedRole = role != null ? role.toUpperCase() : "";
        // Cờ xác định người dùng hiện tại có vai trò Quản trị viên (ADMIN) hay không
        boolean isAdmin = normalizedRole.contains("ADMIN");
        // Cờ xác định người dùng hiện tại có vai trò Giảng viên (LECTURER) hay không
        boolean isLecturer = normalizedRole.contains("LECTURER");
        // Cờ xác định người dùng hiện tại có vai trò Sinh viên (STUDENT) hay không
        boolean isStudent = normalizedRole.contains("STUDENT");

        // Danh sách các lớp học phần mục tiêu mà người dùng được phép xem lịch học
        List<Course> targetCourses;
        if (isAdmin) {
            if (courseIdFilter != null) {
                // Lớp học phần cụ thể được lọc theo yêu cầu của quản trị viên
                Course c = courseRepository.findById(courseIdFilter)
                        .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseIdFilter));
                targetCourses = List.of(c);
            } else {
                targetCourses = courseRepository.findAll();
            }
        } else if (isLecturer) {
            targetCourses = courseRepository.findByLecturerId(userId);
        } else if (isStudent) {
            targetCourses = enrollmentRepository.findByStudentId(userId).stream()
                    .map(StudentEnrollment::getCourse)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toMap(Course::getId, c -> c, (a, b) -> a, LinkedHashMap::new))
                    .values()
                    .stream()
                    .collect(Collectors.toList());
        } else {
            throw new AccessDeniedException("Không có quyền truy cập lịch học.");
        }

        if (!isAdmin && courseIdFilter != null) {
            // Cờ kiểm tra giảng viên hoặc sinh viên có thực sự phụ trách/đăng ký lớp học phần đang lọc hay không
            boolean hasAccess = targetCourses.stream().anyMatch(c -> Objects.equals(c.getId(), courseIdFilter));
            if (!hasAccess) {
                throw new AccessDeniedException("Bạn không có quyền xem lịch của lớp học phần này!");
            }
            targetCourses = targetCourses.stream()
                    .filter(c -> Objects.equals(c.getId(), courseIdFilter))
                    .collect(Collectors.toList());
        }

        if (targetCourses.isEmpty()) {
            return Collections.emptyList();
        }

        // Danh sách các mã ID của các lớp học phần hợp lệ dùng để truy vấn hàng loạt buổi học và phiên điểm danh
        List<Long> courseIds = targetCourses.stream()
                .map(Course::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        if (courseIds.isEmpty()) {
            return Collections.emptyList();
        }

        // Danh sách các buổi học thuộc các lớp mục tiêu (có lọc theo khoảng ngày fromDate - toDate nếu được truyền vào)
        List<CourseLesson> lessons = (fromDate != null && toDate != null)
                ? lessonRepository.findByCourseIdInAndLessonDateBetweenOrderByLessonDateAscStartPeriodAsc(courseIds, fromDate, toDate)
                : lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(courseIds);

        if (lessons.isEmpty()) {
            return Collections.emptyList();
        }

        // Danh sách tất cả các phiên điểm danh thuộc tập các lớp học phần đang truy vấn
        List<ClassSession> sessions = sessionRepository.findByCourseIdIn(courseIds);
        // Bản đồ ánh xạ từ ID buổi học sang phiên điểm danh tương ứng để ghép thông tin nhanh
        Map<Long, ClassSession> lessonSessionMap = sessions.stream()
                .filter(s -> s.getLesson() != null && s.getLesson().getId() != null)
                .collect(Collectors.toMap(s -> s.getLesson().getId(), s -> s, (a, b) -> a));

        // Bộ nhớ đệm tạm lưu sĩ số sinh viên đăng ký theo từng mã lớp học phần để tránh truy vấn lặp lại nhiều lần
        Map<Long, Long> enrolledCountCache = new HashMap<>();
        // Duyệt qua từng mã lớp học phần cid để đếm và lưu sĩ số vào bộ nhớ đệm
        for (Long cid : courseIds) {
            enrolledCountCache.put(cid, enrollmentRepository.countByCourseId(cid));
        }

        // Bản đồ ánh xạ từ ID phiên điểm danh sang bản ghi điểm danh của riêng sinh viên đang đăng nhập
        Map<Long, AttendanceRecord> myRecordBySessionId = Collections.emptyMap();
        if (isStudent) {
            myRecordBySessionId = attendanceRecordRepository.findByStudentId(userId).stream()
                    .filter(r -> r.getSession() != null && r.getSession().getId() != null)
                    .collect(Collectors.toMap(r -> r.getSession().getId(), r -> r, (a, b) -> a));
        }

        // Mốc thời gian hiện tại dùng đồng nhất khi chuyển đổi DTO và xét hạn phiên QR
        Instant now = nowInstant();
        // Biến tham chiếu bất biến tới bản đồ điểm danh cá nhân để sử dụng bên trong biểu thức lambda
        Map<Long, AttendanceRecord> finalMyRecordMap = myRecordBySessionId;

        return lessons.stream().map(lesson -> {
            // Mã ID của lớp học phần chứa buổi học đang xét
            Long cid = lesson.getCourse() != null ? lesson.getCourse().getId() : null;
            // Sĩ số sinh viên đăng ký của lớp học phần lấy từ cache
            long enrolledCount = cid != null ? enrolledCountCache.getOrDefault(cid, 0L) : 0L;
            // Phiên điểm danh QR gắn với buổi học hiện tại (nếu giảng viên đã tạo)
            ClassSession session = lessonSessionMap.get(lesson.getId());
            // Đối tượng DTO buổi học sau khi chuyển đổi các thông tin chung
            CourseLessonDto dto = toDto(lesson, session, enrolledCount, now);

            if (isStudent) {
                if (session != null) {
                    // Bản ghi điểm danh của sinh viên hiện tại trong phiên điểm danh này (nếu đã quét QR)
                    AttendanceRecord rec = finalMyRecordMap.get(session.getId());
                    if (rec != null && rec.getVerificationStatus() != null) {
                        dto.setMyAttendanceStatus(rec.getVerificationStatus().name());
                        dto.setMyScannedAt(rec.getScannedAt() != null ? rec.getScannedAt().toString() : null);
                    } else {
                        // Cờ kiểm tra phiên điểm danh hiện vẫn đang mở và mã QR chưa hết hạn quét hay không
                        boolean stillOpen = (session.getStatus() == SessionStatus.ACTIVE || session.getStatus() == SessionStatus.REOPENED)
                                && (session.getQrExpiresAt() == null || session.getQrExpiresAt().isAfter(now));
                        dto.setMyAttendanceStatus(stillOpen ? "NONE" : "ABSENT");
                    }
                } else {
                    dto.setMyAttendanceStatus("NONE");
                }
            }
            return dto;
        }).collect(Collectors.toList());
    }

    /**
     * Lấy thông tin trạng thái buổi học hiện tại của một lớp học phần để phục vụ màn hình tạo/quản lý mã QR điểm danh.
     * Nhận vào mã lớp học phần (courseId), kiểm tra xem thời điểm hiện tại có đang nằm trong khung giờ của buổi học nào không:
     * - Nếu đang trong giờ học: kiểm tra buổi đó đã tạo phiên QR chưa, có thể tạo mới hoặc mở lại (reopen) phiên QR không.
     * - Nếu ngoài giờ học: tìm buổi học kế tiếp sắp diễn ra (hoặc thông báo đã hoàn tất toàn bộ lịch học) để hướng dẫn người dùng.
     * Trả về một Map chứa đầy đủ cờ trạng thái, thông tin buổi học hiện tại/tiếp theo và thông điệp mô tả.
     *
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getCurrentLessonStatus(Long courseId) {
        // Thực thể lớp học phần cần kiểm tra trạng thái buổi học hiện tại
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        // Mốc thời gian hiện tại của máy chủ dùng làm chuẩn kiểm tra khung giờ học
        Instant now = nowInstant();
        // Tổng số sinh viên đăng ký trong lớp học phần
        long enrolledCount = enrollmentRepository.countByCourseId(courseId);
        // Bản đồ kết quả chứa dữ liệu trạng thái buổi học và khả năng tạo/mở lại QR trả về cho client
        Map<String, Object> result = new HashMap<>();
        result.put("courseId", course.getId());
        result.put("courseName", course.getName());
        result.put("serverTime", now.atZone(VN_ZONE).format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));

        // Kết quả tìm kiếm buổi học đang diễn ra ngay tại thời điểm hiện tại (nếu có)
        Optional<CourseLesson> activeOpt = findActiveLessonForCourse(courseId, now);
        if (activeOpt.isPresent()) {
            // Thực thể buổi học đang diễn ra tại thời điểm hiện tại
            CourseLesson active = activeOpt.get();
            // Kết quả kiểm tra xem buổi học đang diễn ra này đã từng được tạo phiên điểm danh QR nào chưa
            Optional<ClassSession> existingSessionOpt = sessionRepository.findByLessonId(active.getId());
            // Đối tượng DTO biểu diễn thông tin chi tiết của buổi học đang diễn ra
            CourseLessonDto activeDto = toDto(active, existingSessionOpt.orElse(null), enrolledCount, now);
            result.put("inLessonTime", true);
            result.put("currentLesson", activeDto);

            if (existingSessionOpt.isPresent()) {
                // Phiên điểm danh QR đã tồn tại của buổi học hiện tại
                ClassSession existing = existingSessionOpt.get();
                result.put("canCreateQr", false);
                result.put("hasSession", true);
                result.put("sessionId", existing.getId().toString());
                result.put("sessionStatus", existing.getStatus().name());
                result.put("canReopen", canSessionReopenWithinLesson(existing, now));
                result.put("hasReopened", existing.getReopenedAt() != null);
                result.put("message", "Buổi " + active.getLessonOrder() + " đã được tạo mã QR. Mỗi buổi chỉ được tạo 1 mã duy nhất.");
            } else {
                result.put("canCreateQr", course.calculateIsActive());
                result.put("hasSession", false);
                result.put("message", course.calculateIsActive()
                        ? "Đang trong thời gian " + formatLessonWindow(active) + ". Có thể tạo mã QR."
                        : "Học phần đã kết thúc, không thể tạo mã QR.");
            }
        } else {
            result.put("inLessonTime", false);
            result.put("canCreateQr", false);
            result.put("hasSession", false);
            result.put("currentLesson", null);
            // Kết quả tìm kiếm buổi học tiếp theo gần nhất trong tương lai khi hiện tại không có buổi nào đang học
            Optional<CourseLesson> nextOpt = findNextUpcomingLesson(courseId, now);
            if (nextOpt.isPresent()) {
                // Thực thể buổi học sắp diễn ra tiếp theo của lớp học phần
                CourseLesson next = nextOpt.get();
                result.put("nextLesson", toDto(next, null, enrolledCount, now));
                result.put("message", "Hiện không nằm trong thời gian học của lớp này. Buổi học tiếp theo: " + formatLessonWindow(next));
            } else {
                // Tổng số buổi học đã cấu hình cho lớp dùng để phân biệt lớp chưa có lịch hay đã học xong hết các buổi
                long totalLessons = lessonRepository.countByCourseId(courseId);
                result.put("nextLesson", null);
                result.put("message", totalLessons == 0
                        ? "Lớp học phần này chưa được cấu hình lịch buổi học."
                        : "Hiện không nằm trong thời gian học và lớp đã kết thúc tất cả các buổi học theo lịch.");
            }
        }
        return result;
    }

    /**
     * Chuyển đổi thực thể buổi học (CourseLesson) cùng phiên điểm danh (ClassSession) sang đối tượng DTO (CourseLessonDto).
     * Nhận vào thực thể buổi học, phiên điểm danh đi kèm (có thể null), sĩ số lớp và thời điểm hiện tại (now):
     * gán thông tin môn học/lớp học phần/giảng viên/học kỳ, tra cứu giờ bắt đầu - kết thúc theo tiết học,
     * tính toán số lượng sinh viên đã điểm danh hợp lệ, xác định trạng thái buổi học (UPCOMING, IN_PROGRESS, COMPLETED, MISSED)
     * và xác định quyền cho phép chỉnh sửa lịch của buổi học đó. Trả về đối tượng CourseLessonDto hoàn chỉnh.
     *
     * @author baodang96
     */
    public CourseLessonDto toDto(CourseLesson lesson, ClassSession session, long enrolledCount, Instant now) {
        // Đối tượng DTO đích chứa toàn bộ dữ liệu buổi học trả về cho tầng giao diện/API
        CourseLessonDto dto = new CourseLessonDto();
        // Thực thể lớp học phần quản lý buổi học hiện tại
        Course course = lesson.getCourse();
        dto.setId(lesson.getId());
        dto.setCourseId(course != null ? course.getId() : null);
        if (course != null) {
            dto.setCourseName(course.getName());
            dto.setCourseCode(course.getCode());
            if (course.getSubject() != null) {
                dto.setSubjectName(course.getSubject().getName());
                dto.setSubjectCode(course.getSubject().getCode());
            } else {
                dto.setSubjectName(course.getName());
                dto.setSubjectCode(course.getCode());
            }
            dto.setLecturerName(course.getLecturer() != null ? course.getLecturer().getName() : "IUH");
            dto.setSemesterName(course.getSemester() != null ? course.getSemester().getName() : "");
            dto.setCourseActive(course.calculateIsActive());
        }
        dto.setLessonOrder(lesson.getLessonOrder());
        dto.setLessonDate(lesson.getLessonDate());
        dto.setNumPeriods(lesson.getNumPeriods());
        dto.setStartPeriod(lesson.getStartPeriod());
        dto.setEndPeriod(lesson.getEndPeriod());

        // Thông tin cấu hình tiết bắt đầu để trích xuất giờ bắt đầu và ca học (Sáng/Chiều/Tối)
        StudyPeriod sp = getStudyPeriod(lesson.getStartPeriod());
        // Thông tin cấu hình tiết kết thúc để trích xuất giờ kết thúc của buổi học
        StudyPeriod ep = getStudyPeriod(lesson.getEndPeriod());
        if (sp != null) {
            dto.setStartTime(sp.getStartTime().format(TIME_FMT));
            dto.setShift(sp.getShift());
        }
        if (ep != null) {
            dto.setEndTime(ep.getEndTime().format(TIME_FMT));
        }

        // Mốc thời gian bắt đầu buổi học dùng để xét trạng thái diễn ra và khóa quyền chỉnh sửa
        Instant startInstant = getLessonStartInstant(lesson);
        // Mốc thời gian kết thúc buổi học dùng để phân biệt đang diễn ra hay đã bỏ trống (MISSED)
        Instant endInstant = getLessonEndInstant(lesson);

        if (session != null) {
            dto.setSessionId(session.getId().toString());
            dto.setSessionStatus(session.getStatus().name());
            dto.setCanReopen(canSessionReopenWithinLesson(session, now));
            dto.setHasReopened(session.getReopenedAt() != null);
            dto.setAttendanceCount(attendanceRecordRepository.countVerifiedBySessionId(session.getId()));
            dto.setEnrolledCount(enrolledCount);
            dto.setCanCreateQr(false);
            dto.setStatus(isLessonInProgress(lesson, now) && (session.getStatus() == SessionStatus.ACTIVE || session.getStatus() == SessionStatus.REOPENED)
                    ? "IN_PROGRESS" : "COMPLETED");
        } else {
            // Cờ đánh dấu buổi học hiện đang nằm trong khung giờ diễn ra hay không
            boolean inProgress = isLessonInProgress(lesson, now);
            // Cờ đánh dấu lớp học phần vẫn đang còn hiệu lực hoạt động để cho phép tạo mã QR
            boolean activeCourse = course == null || course.calculateIsActive();
            dto.setCanCreateQr(inProgress && activeCourse);
            dto.setEnrolledCount(enrolledCount);
            if (now.isBefore(startInstant)) {
                dto.setStatus("UPCOMING");
            } else if (!now.isAfter(endInstant)) {
                dto.setStatus("IN_PROGRESS");
            } else {
                dto.setStatus("MISSED"); // Bỏ trống (đã qua giờ học nhưng không tạo QR)
            }
        }

        // Quy tắc đã xác nhận: Mọi buổi đã diễn ra (now >= startInstant) hoặc đã có phiên QR đều bị khóa chỉnh sửa
        dto.setEditable(now.isBefore(startInstant) && session == null);
        return dto;
    }
}
