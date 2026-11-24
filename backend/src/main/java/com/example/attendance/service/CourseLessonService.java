package com.example.attendance.service;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.entity.AttendanceRecord;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.CourseLesson;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.StudyPeriod;
import com.example.attendance.exception.ResourceNotFoundException;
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

@Service
public class CourseLessonService {

    public static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private static final Map<Integer, StudyPeriod> DEFAULT_PERIODS = buildDefaultPeriods();

    private final CourseLessonRepository lessonRepository;
    private final StudyPeriodRepository studyPeriodRepository;
    private final CourseRepository courseRepository;
    private final ClassSessionRepository sessionRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private Clock clock;
    private volatile Map<Integer, StudyPeriod> cachedPeriods;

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

    public void setClock(Clock clock) {
        this.clock = clock != null ? clock : Clock.system(VN_ZONE);
    }

    public Instant nowInstant() {
        return Instant.now(clock);
    }

    private static Map<Integer, StudyPeriod> buildDefaultPeriods() {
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

    private Map<Integer, StudyPeriod> getPeriodMap() {
        Map<Integer, StudyPeriod> local = this.cachedPeriods;
        if (local != null && local.size() >= 16) {
            return local;
        }
        List<StudyPeriod> fromDb = studyPeriodRepository.findAllByOrderByPeriodNumberAsc();
        if (fromDb != null && fromDb.size() >= 16) {
            Map<Integer, StudyPeriod> map = new LinkedHashMap<>();
            for (StudyPeriod p : fromDb) {
                map.put(p.getPeriodNumber(), p);
            }
            this.cachedPeriods = Collections.unmodifiableMap(map);
            return this.cachedPeriods;
        }
        return DEFAULT_PERIODS;
    }

    public List<StudyPeriod> getAllStudyPeriods() {
        return new ArrayList<>(getPeriodMap().values());
    }

    public StudyPeriod getStudyPeriod(int periodNumber) {
        return getPeriodMap().get(periodNumber);
    }

    /**
     * Kiểm tra ràng buộc 1 buổi học chỉ tồn tại trong 1 ca duy nhất:
     * - Ca Sáng (SANG): Tiết 1..6 (tối đa 6 tiết)
     * - Ca Chiều (CHIEU): Tiết 7..12 (tối đa 6 tiết)
     * - Ca Tối (TOI): Tiết 13..16 (tối đa 4 tiết)
     */
    public int validateSingleShiftAndGetEndPeriod(Integer startPeriod, Integer numPeriods, String contextLabel) {
        if (startPeriod == null || startPeriod < 1 || startPeriod > 16) {
            throw new IllegalArgumentException(contextLabel + ": Tiết bắt đầu phải nằm trong khoảng 1 đến 16!");
        }
        if (numPeriods == null || numPeriods < 1) {
            throw new IllegalArgumentException(contextLabel + ": Số tiết học phải lớn hơn hoặc bằng 1!");
        }
        int endPeriod = startPeriod + numPeriods - 1;
        if (endPeriod > 16) {
            throw new IllegalArgumentException(String.format(
                    "%s: Tiết bắt đầu %d + %d tiết vượt quá Tiết 16 (tiết kết thúc = %d)!",
                    contextLabel, startPeriod, numPeriods, endPeriod));
        }
        StudyPeriod sp = getStudyPeriod(startPeriod);
        StudyPeriod ep = getStudyPeriod(endPeriod);
        if (sp == null || ep == null || !Objects.equals(sp.getShift(), ep.getShift())) {
            throw new IllegalArgumentException(String.format(
                    "%s: Tiết %d–%d bị vắt qua nhiều ca học! Một buổi học chỉ được nằm trong 1 ca duy nhất (Sáng: Tiết 1–6 tối đa 6 tiết, Chiều: Tiết 7–12 tối đa 6 tiết, Tối: Tiết 13–16 tối đa 4 tiết).",
                    contextLabel, startPeriod, endPeriod));
        }
        return endPeriod;
    }

    public Instant getLessonStartInstant(CourseLesson lesson) {
        StudyPeriod start = getStudyPeriod(lesson.getStartPeriod());
        LocalTime startTime = start != null ? start.getStartTime() : LocalTime.of(6, 30);
        return ZonedDateTime.of(lesson.getLessonDate(), startTime, VN_ZONE).toInstant();
    }

    public Instant getLessonEndInstant(CourseLesson lesson) {
        StudyPeriod end = getStudyPeriod(lesson.getEndPeriod());
        LocalTime endTime = end != null ? end.getEndTime() : LocalTime.of(21, 30);
        return ZonedDateTime.of(lesson.getLessonDate(), endTime, VN_ZONE).toInstant();
    }

    public boolean isLessonStartedOrPassed(CourseLesson lesson, Instant now) {
        return !now.isBefore(getLessonStartInstant(lesson));
    }

    public boolean isLessonInProgress(CourseLesson lesson, Instant now) {
        Instant start = getLessonStartInstant(lesson);
        Instant end = getLessonEndInstant(lesson);
        return !now.isBefore(start) && !now.isAfter(end);
    }

    public boolean canSessionReopenWithinLesson(ClassSession session, Instant now) {
        if (session == null || session.getStatus() != SessionStatus.EXPIRED || session.getReopenedAt() != null) {
            return false;
        }
        Instant createdRef = session.getStartedAt() != null ? session.getStartedAt() : session.getOriginalExpiredAt();
        if (createdRef == null || !now.isBefore(createdRef.plus(1, ChronoUnit.HOURS))) {
            return false;
        }
        if (session.getLesson() != null) {
            Instant lessonEnd = getLessonEndInstant(session.getLesson());
            return !now.isAfter(lessonEnd);
        }
        return true;
    }

    public Optional<CourseLesson> findActiveLessonForCourse(Long courseId, Instant now) {
        LocalDate today = now.atZone(VN_ZONE).toLocalDate();
        List<CourseLesson> todayLessons = lessonRepository.findByCourseIdAndLessonDateOrderByStartPeriodAsc(courseId, today);
        return todayLessons.stream()
                .filter(l -> isLessonInProgress(l, now))
                .findFirst();
    }

    public Optional<CourseLesson> findNextUpcomingLesson(Long courseId, Instant now) {
        List<CourseLesson> all = lessonRepository.findByCourseIdOrderByLessonDateAscStartPeriodAsc(courseId);
        return all.stream()
                .filter(l -> getLessonStartInstant(l).isAfter(now))
                .findFirst();
    }

    public String formatLessonWindow(CourseLesson lesson) {
        StudyPeriod sp = getStudyPeriod(lesson.getStartPeriod());
        StudyPeriod ep = getStudyPeriod(lesson.getEndPeriod());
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
     * Validate và lưu danh sách buổi học cho lớp học phần mới tạo.
     * Tự động sắp xếp theo (lessonDate ASC, startPeriod ASC) và đánh số Buổi 1..N.
     */
    @Transactional
    public List<CourseLesson> createLessonsForCourse(Course course, List<CourseLessonDto> lessonDtos) {
        if (lessonDtos == null || lessonDtos.isEmpty()) {
            throw new IllegalArgumentException("Danh sách lịch các buổi học không được để trống!");
        }

        int expectedSessions = course.getTotalSessions();
        int expectedPeriods = course.getTotalPeriods();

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
            if (dto.getLessonDate() == null) {
                throw new IllegalArgumentException("Dòng " + rowNum + ": Ngày học không được để trống!");
            }
            int endPeriod = validateSingleShiftAndGetEndPeriod(
                    dto.getStartPeriod(),
                    dto.getNumPeriods(),
                    "Dòng " + rowNum + " (Ngày " + dto.getLessonDate().format(DATE_FMT) + ")"
            );
            dto.setEndPeriod(endPeriod);
            sumPeriods += dto.getNumPeriods();
        }

        if (sumPeriods != expectedPeriods) {
            throw new IllegalArgumentException(String.format(
                    "Tổng số tiết học trong lịch (%d tiết) không khớp với Tổng số tiết học của lớp (%d tiết)!",
                    sumPeriods, expectedPeriods));
        }

        // Sắp xếp tăng dần theo ngày học & tiết bắt đầu
        sorted.sort(Comparator.comparing(CourseLessonDto::getLessonDate)
                .thenComparing(CourseLessonDto::getStartPeriod));

        // Kiểm tra trùng tiết trong cùng ngày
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

        List<CourseLesson> entities = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            CourseLessonDto dto = sorted.get(i);
            CourseLesson entity = new CourseLesson(course, i + 1, dto.getLessonDate(), dto.getNumPeriods(), dto.getStartPeriod());
            entities.add(entity);
        }

        return lessonRepository.saveAll(entities);
    }

    /**
     * Quản trị viên chỉnh sửa Ngày học và Tiết bắt đầu của một buổi học.
     * - Khóa không cho chỉnh sửa mọi buổi học đã diễn ra (now >= lessonStart) hoặc đã có phiên QR.
     * - Tự động tính lại tiết kết thúc = startPeriod + numPeriods - 1 (<= 16).
     * - Tự động sắp xếp lại toàn bộ buổi học theo thời gian tăng dần và cập nhật lại số thứ tự Buổi 1..N.
     */
    @Transactional
    public List<CourseLessonDto> updateLessonSchedule(Long courseId, Long lessonId, LocalDate newDate, Integer newStartPeriod) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        CourseLesson target = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy buổi học: " + lessonId));

        if (!target.getCourse().getId().equals(course.getId())) {
            throw new IllegalArgumentException("Buổi học không thuộc lớp học phần này!");
        }

        if (!course.calculateIsActive()) {
            throw new IllegalStateException("Lớp học phần đã kết thúc, không thể chỉnh sửa lịch buổi học!");
        }

        Instant now = nowInstant();
        if (isLessonStartedOrPassed(target, now) || sessionRepository.existsByLessonId(target.getId())) {
            throw new IllegalStateException("Buổi học này đã diễn ra nên bị khóa, không thể chỉnh sửa thời gian!");
        }

        if (newDate == null) {
            throw new IllegalArgumentException("Ngày học mới không được để trống!");
        }
        int newEndPeriod = validateSingleShiftAndGetEndPeriod(
                newStartPeriod,
                target.getNumPeriods(),
                "Buổi " + target.getLessonOrder()
        );

        StudyPeriod newSp = getStudyPeriod(newStartPeriod);
        Instant newStartInstant = ZonedDateTime.of(newDate, newSp.getStartTime(), VN_ZONE).toInstant();
        if (!newStartInstant.isAfter(now)) {
            throw new IllegalArgumentException("Thời gian mới của buổi học phải nằm ở tương lai (sau thời điểm hiện tại)!");
        }

        List<CourseLesson> allLessons = lessonRepository.findByCourseIdOrderByLessonOrderAsc(courseId);
        for (CourseLesson other : allLessons) {
            if (other.getId().equals(target.getId())) continue;
            if (other.getLessonDate().equals(newDate)) {
                boolean overlaps = newStartPeriod <= other.getEndPeriod() && other.getStartPeriod() <= newEndPeriod;
                if (overlaps) {
                    throw new IllegalArgumentException(String.format(
                            "Khung giờ mới (Ngày %s, Tiết %d-%d) bị trùng với Buổi %d (Tiết %d-%d)!",
                            newDate.format(DATE_FMT), newStartPeriod, newEndPeriod,
                            other.getLessonOrder(), other.getStartPeriod(), other.getEndPeriod()));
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
        List<CourseLesson> changedOrder = new ArrayList<>();
        for (int i = 0; i < allLessons.size(); i++) {
            CourseLesson l = allLessons.get(i);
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

            for (int i = 0; i < allLessons.size(); i++) {
                CourseLesson l = allLessons.get(i);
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

    @Transactional(readOnly = true)
    public List<CourseLessonDto> getLessonsForCourse(Long courseId) {
        List<CourseLesson> lessons = lessonRepository.findByCourseIdOrderByLessonOrderAsc(courseId);
        List<ClassSession> sessions = sessionRepository.findByCourseId(courseId);
        Map<Long, ClassSession> lessonSessionMap = sessions.stream()
                .filter(s -> s.getLesson() != null && s.getLesson().getId() != null)
                .collect(Collectors.toMap(s -> s.getLesson().getId(), s -> s, (a, b) -> a));

        long enrolledCount = enrollmentRepository.countByCourseId(courseId);
        Instant now = nowInstant();

        return lessons.stream()
                .map(l -> toDto(l, lessonSessionMap.get(l.getId()), enrolledCount, now))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CourseLessonDto> getScheduleForUser(Long userId, String role, LocalDate fromDate, LocalDate toDate, Long courseIdFilter) {
        String normalizedRole = role != null ? role.toUpperCase() : "";
        boolean isAdmin = normalizedRole.contains("ADMIN");
        boolean isLecturer = normalizedRole.contains("LECTURER");
        boolean isStudent = normalizedRole.contains("STUDENT");

        List<Course> targetCourses;
        if (isAdmin) {
            if (courseIdFilter != null) {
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

        List<Long> courseIds = targetCourses.stream()
                .map(Course::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toList());

        if (courseIds.isEmpty()) {
            return Collections.emptyList();
        }

        List<CourseLesson> lessons = (fromDate != null && toDate != null)
                ? lessonRepository.findByCourseIdInAndLessonDateBetweenOrderByLessonDateAscStartPeriodAsc(courseIds, fromDate, toDate)
                : lessonRepository.findByCourseIdInOrderByLessonDateAscStartPeriodAsc(courseIds);

        if (lessons.isEmpty()) {
            return Collections.emptyList();
        }

        List<ClassSession> sessions = sessionRepository.findByCourseIdIn(courseIds);
        Map<Long, ClassSession> lessonSessionMap = sessions.stream()
                .filter(s -> s.getLesson() != null && s.getLesson().getId() != null)
                .collect(Collectors.toMap(s -> s.getLesson().getId(), s -> s, (a, b) -> a));

        Map<Long, Long> enrolledCountCache = new HashMap<>();
        for (Long cid : courseIds) {
            enrolledCountCache.put(cid, enrollmentRepository.countByCourseId(cid));
        }

        Map<Long, AttendanceRecord> myRecordBySessionId = Collections.emptyMap();
        if (isStudent) {
            myRecordBySessionId = attendanceRecordRepository.findByStudentId(userId).stream()
                    .filter(r -> r.getSession() != null && r.getSession().getId() != null)
                    .collect(Collectors.toMap(r -> r.getSession().getId(), r -> r, (a, b) -> a));
        }

        Instant now = nowInstant();
        Map<Long, AttendanceRecord> finalMyRecordMap = myRecordBySessionId;

        return lessons.stream().map(lesson -> {
            Long cid = lesson.getCourse() != null ? lesson.getCourse().getId() : null;
            long enrolledCount = cid != null ? enrolledCountCache.getOrDefault(cid, 0L) : 0L;
            ClassSession session = lessonSessionMap.get(lesson.getId());
            CourseLessonDto dto = toDto(lesson, session, enrolledCount, now);

            if (isStudent) {
                if (session != null) {
                    AttendanceRecord rec = finalMyRecordMap.get(session.getId());
                    if (rec != null && rec.getVerificationStatus() != null) {
                        dto.setMyAttendanceStatus(rec.getVerificationStatus().name());
                        dto.setMyScannedAt(rec.getScannedAt() != null ? rec.getScannedAt().toString() : null);
                    } else {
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

    @Transactional(readOnly = true)
    public Map<String, Object> getCurrentLessonStatus(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lớp học phần: " + courseId));

        Instant now = nowInstant();
        long enrolledCount = enrollmentRepository.countByCourseId(courseId);
        Map<String, Object> result = new HashMap<>();
        result.put("courseId", course.getId());
        result.put("courseName", course.getName());
        result.put("serverTime", now.atZone(VN_ZONE).format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));

        Optional<CourseLesson> activeOpt = findActiveLessonForCourse(courseId, now);
        if (activeOpt.isPresent()) {
            CourseLesson active = activeOpt.get();
            Optional<ClassSession> existingSessionOpt = sessionRepository.findByLessonId(active.getId());
            CourseLessonDto activeDto = toDto(active, existingSessionOpt.orElse(null), enrolledCount, now);
            result.put("inLessonTime", true);
            result.put("currentLesson", activeDto);

            if (existingSessionOpt.isPresent()) {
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
            Optional<CourseLesson> nextOpt = findNextUpcomingLesson(courseId, now);
            if (nextOpt.isPresent()) {
                CourseLesson next = nextOpt.get();
                result.put("nextLesson", toDto(next, null, enrolledCount, now));
                result.put("message", "Hiện không nằm trong thời gian học của lớp này. Buổi học tiếp theo: " + formatLessonWindow(next));
            } else {
                long totalLessons = lessonRepository.countByCourseId(courseId);
                result.put("nextLesson", null);
                result.put("message", totalLessons == 0
                        ? "Lớp học phần này chưa được cấu hình lịch buổi học."
                        : "Hiện không nằm trong thời gian học và lớp đã kết thúc tất cả các buổi học theo lịch.");
            }
        }
        return result;
    }

    public CourseLessonDto toDto(CourseLesson lesson, ClassSession session, long enrolledCount, Instant now) {
        CourseLessonDto dto = new CourseLessonDto();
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

        StudyPeriod sp = getStudyPeriod(lesson.getStartPeriod());
        StudyPeriod ep = getStudyPeriod(lesson.getEndPeriod());
        if (sp != null) {
            dto.setStartTime(sp.getStartTime().format(TIME_FMT));
            dto.setShift(sp.getShift());
        }
        if (ep != null) {
            dto.setEndTime(ep.getEndTime().format(TIME_FMT));
        }

        Instant startInstant = getLessonStartInstant(lesson);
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
            boolean inProgress = isLessonInProgress(lesson, now);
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
