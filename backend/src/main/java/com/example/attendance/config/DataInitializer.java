package com.example.attendance.config;

import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final ClassGroupRepository classGroupRepository;
    private final DepartmentRepository departmentRepository;
    private final SubjectRepository subjectRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final SemesterRepository semesterRepository;
    private final StudyPeriodRepository studyPeriodRepository;
    private final CourseLessonRepository courseLessonRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(JdbcTemplate jdbcTemplate,
                           UserRepository userRepository,
                           CourseRepository courseRepository,
                           ClassGroupRepository classGroupRepository,
                           DepartmentRepository departmentRepository,
                           SubjectRepository subjectRepository,
                           StudentEnrollmentRepository studentEnrollmentRepository,
                           SemesterRepository semesterRepository,
                           StudyPeriodRepository studyPeriodRepository,
                           CourseLessonRepository courseLessonRepository,
                           PasswordEncoder passwordEncoder) {
        this.jdbcTemplate = jdbcTemplate;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.classGroupRepository = classGroupRepository;
        this.departmentRepository = departmentRepository;
        this.subjectRepository = subjectRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.semesterRepository = semesterRepository;
        this.studyPeriodRepository = studyPeriodRepository;
        this.courseLessonRepository = courseLessonRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        try {
            try {
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS class_group_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(20) DEFAULT 'Nam';");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS dob DATE;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS total_sessions INT NOT NULL DEFAULT 15;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS total_periods INT NOT NULL DEFAULT 45;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS subject_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS lecturer_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE student_enrollments ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS lesson_id BIGINT;");
                jdbcTemplate.execute("ALTER TABLE attendance_score_configs ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                try {
                    jdbcTemplate.execute("SELECT setval(pg_get_serial_sequence('semesters', 'id'), COALESCE((SELECT MAX(id) FROM semesters), 1) + 1);");
                } catch (Exception seqEx) {
                    log.warn("[POSTGRES DDL] Semester sequence note: {}", seqEx.getMessage());
                }
            } catch (Exception ex) {
                log.warn("[POSTGRES DDL] Column check note: {}", ex.getMessage());
            }

            // Seed 16 khung giờ tiết học chuẩn theo test/thoi-gian-hoc.md
            seedStudyPeriods();

            // Sync any existing courses without subject or active status
            Department defaultDept = departmentRepository.findByCode("CNTT").orElseGet(() ->
                    departmentRepository.save(new Department("CNTT", "Khoa Công Nghệ Thông Tin")));

            Subject defaultSubject = subjectRepository.findByCode("CS201")
                    .or(() -> subjectRepository.findByCode("4203001"))
                    .or(() -> subjectRepository.findAll().stream().findFirst())
                    .orElseGet(() -> subjectRepository.save(new Subject("CS201", "Lập Trình Web (Java Spring)", defaultDept, 3)));

            // 0. Initialize Semesters if none exist
            Semester semExpired = null;
            Semester sem2 = null;
            if (semesterRepository.count() == 0) {
                try {
                    semExpired = semesterRepository.save(new Semester("HK1-2025-2026", LocalDate.of(2025, 8, 1), LocalDate.of(2025, 12, 31)));
                    sem2 = semesterRepository.save(new Semester("HK1-2026-2027", LocalDate.of(2026, 8, 1), LocalDate.of(2026, 12, 31)));
                } catch (Exception ex) {
                    log.warn("Semester save note: {}", ex.getMessage());
                }
            } else {
                // Clean up unused legacy test semesters HK1-2025 and HK2-2026 if they have 0 courses
                semesterRepository.findByName("HK1-2025").ifPresent(s -> {
                    if (courseRepository.findBySemesterId(s.getId()).isEmpty()) {
                        semesterRepository.delete(s);
                    }
                });
                semesterRepository.findByName("HK2-2026").ifPresent(s -> {
                    if (courseRepository.findBySemesterId(s.getId()).isEmpty()) {
                        semesterRepository.delete(s);
                    }
                });
            }

            // Seed nominal classes (Lớp danh nghĩa)
            ClassGroup nominalA = classGroupRepository.findByName("DHKTPM17A").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17A", defaultDept)));
            ClassGroup nominalB = classGroupRepository.findByName("DHKTPM17B").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17B", defaultDept)));

            // Only seed users and initial courses if database is empty
            long userCount = userRepository.count();
            if (userCount > 0) {
                // Ensure existing student users have nominal classes assigned if missing and studentCode is set
                List<User> existingStudents = userRepository.findByRole(Role.STUDENT);
                String[] sampleEmails = {
                    "an.nguyen2025@student.iuh.edu.vn", "binh.tran2025@student.iuh.edu.vn", "cuong.le2025@student.iuh.edu.vn", "duc.pham2025@student.iuh.edu.vn", "em.vu2025@student.iuh.edu.vn",
                    "phuc.do2025@student.iuh.edu.vn", "giang.hoang2025@student.iuh.edu.vn", "hung.bui2025@student.iuh.edu.vn", "yen.dang2025@student.iuh.edu.vn", "khoa.ho2025@student.iuh.edu.vn",
                    "lam.ngo2025@student.iuh.edu.vn", "nam.duong2025@student.iuh.edu.vn", "oanh.ly2025@student.iuh.edu.vn", "phong.vo2025@student.iuh.edu.vn", "quan.mai2025@student.iuh.edu.vn",
                    "son.dinh2025@student.iuh.edu.vn", "tu.trinh2025@student.iuh.edu.vn", "uyen.lam2025@student.iuh.edu.vn", "vinh.phan2025@student.iuh.edu.vn", "xuan.doan2025@student.iuh.edu.vn",
                    "bao.chau2025@student.iuh.edu.vn", "chau.luong2025@student.iuh.edu.vn", "dat.ha2025@student.iuh.edu.vn", "duyen.ta2025@student.iuh.edu.vn", "hieu.cao2025@student.iuh.edu.vn",
                    "ha.truong2025@student.iuh.edu.vn", "kiet.quach2025@student.iuh.edu.vn", "linh.thai2025@student.iuh.edu.vn", "long.nghiem2025@student.iuh.edu.vn", "mai.lieu2025@student.iuh.edu.vn",
                    "nghia.hua2025@student.iuh.edu.vn", "nguyen.ton2025@student.iuh.edu.vn", "phat.diep2025@student.iuh.edu.vn", "quynh.on2025@student.iuh.edu.vn", "tai.trieu2025@student.iuh.edu.vn",
                    "thao.doan2025@student.iuh.edu.vn", "thinh.bach2025@student.iuh.edu.vn", "tien.van2025@student.iuh.edu.vn", "toan.khong2025@student.iuh.edu.vn", "tran.an2025@student.iuh.edu.vn",
                    "trung.luu2025@student.iuh.edu.vn", "vy.cu2025@student.iuh.edu.vn", "vu.thach2025@student.iuh.edu.vn", "dang.nong2025@student.iuh.edu.vn", "doan.tran2025@student.iuh.edu.vn"
                };
                Map<String, String> emailToCodeMap = new HashMap<>();
                for (int i = 0; i < sampleEmails.length; i++) {
                    emailToCodeMap.put(sampleEmails[i], String.format("SV2025%03d", i + 1));
                }

                for (int i = 0; i < existingStudents.size(); i++) {
                    User s = existingStudents.get(i);
                    boolean modified = false;
                    if (s.getClassGroup() == null) {
                        s.setClassGroup(i % 2 == 0 ? nominalA : nominalB);
                        modified = true;
                    }
                    if (emailToCodeMap.containsKey(s.getEmail())) {
                        s.setStudentCode(emailToCodeMap.get(s.getEmail()));
                        modified = true;
                    } else if (s.getEmail() != null && s.getEmail().startsWith("student")) {
                        try {
                            String numStr = s.getEmail().replaceAll("[^0-9]", "");
                            if (!numStr.isEmpty()) {
                                s.setStudentCode(String.format("SV2025%03d", Integer.parseInt(numStr)));
                                modified = true;
                            }
                        } catch (Exception ignored) {}
                    }
                    if (modified) {
                        userRepository.save(s);
                    }
                }
                log.info("[DataInitializer] Database already initialized (found {} users). Updated student codes.", userCount);
                return;
            }

            log.info("[DataInitializer] Database is empty. Seeding initial data...");

            // 1. Initialize Users (Admin, Lecturer, 48 Students)
            User admin = userRepository.save(new User("Admin System", "admin@attendance.com", passwordEncoder.encode("admin123"), Role.ADMIN, "Nam"));
            User lecturer = userRepository.save(new User("TS. Nguyễn Văn A", "lecturer@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER, "Nam"));

            // 2. Initialize Course Sections (Học phần / Lớp học phần)
            Course course1 = courseRepository.save(new Course(defaultSubject, "DHKTPM17A - Nhóm 1", sem2, lecturer, 15));
            Course course2 = courseRepository.save(new Course(defaultSubject, "DHKTPM17B - Nhóm 1", sem2, lecturer, 15));

            // Expired course to test read-only feature
            Course expiredCourse = new Course(defaultSubject, "DHKTPM16A - Nhóm 1", semExpired, lecturer, 15);
            expiredCourse.setIsActive(false);
            expiredCourse = courseRepository.save(expiredCourse);

            // Seed default lessons for initial courses
            seedLessonsForCourseIfEmpty(course1, LocalDate.of(2026, 8, 10), 1);
            seedLessonsForCourseIfEmpty(course2, LocalDate.of(2026, 8, 11), 7);
            seedLessonsForCourseIfEmpty(expiredCourse, LocalDate.of(2025, 8, 10), 1);

            // 3. Initialize 48 Students and assign nominal classes
            String[] hoNames = {"Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"};
            String[] demNames = {"Văn", "Thị", "Hoàng", "Minh", "Thanh", "Gia", "Bích", "Quốc", "Phương", "Anh", "Đức", "Tấn"};
            String[] tenNames = {"An", "Bình", "Cường", "Đức", "Em", "Phúc", "Giang", "Hùng", "Yến", "Khoa", "Lâm", "Nam", "Oanh", "Phong", "Quân", "Sơn", "Tú", "Uyên", "Vinh", "Xuân"};

            List<User> students = new ArrayList<>();
            for (int i = 1; i <= 48; i++) {
                String email = "student" + i + "@attendance.com";
                String name = hoNames[i % hoNames.length] + " " + demNames[i % demNames.length] + " " + tenNames[i % tenNames.length];
                String gender = (i % 2 == 0) ? "Nữ" : "Nam";
                User student = new User(name, email, passwordEncoder.encode("student123"), Role.STUDENT, gender);
                student.setStudentCode(String.format("SV2025%03d", i));
                student.setClassGroup(i % 2 == 0 ? nominalA : nominalB);
                student = userRepository.save(student);
                students.add(student);
            }

            // Enroll students into course sections
            for (int i = 0; i < students.size(); i++) {
                User st = students.get(i);
                StudentEnrollment enrollment = new StudentEnrollment(course1, st);
                if (i == 2 || i == 12 || i == 25) {
                    enrollment.setExamBanned(true);
                }
                studentEnrollmentRepository.save(enrollment);

                if (i < 24) {
                    studentEnrollmentRepository.save(new StudentEnrollment(course2, st));
                }
            }

            log.info("Initialized departments, subjects, nominal classes, course sections, and enrolled students successfully.");
        } catch (Exception e) {
            log.error("Failed to check database tables or seed data: {}", e.getMessage(), e);
        }
    }

    private void seedStudyPeriods() {
        if (studyPeriodRepository.count() >= 16) return;
        List<StudyPeriod> periods = List.of(
                // Sáng
                new StudyPeriod(1, "SANG", java.time.LocalTime.of(6, 30), java.time.LocalTime.of(7, 20)),
                new StudyPeriod(2, "SANG", java.time.LocalTime.of(7, 20), java.time.LocalTime.of(8, 10)),
                new StudyPeriod(3, "SANG", java.time.LocalTime.of(8, 10), java.time.LocalTime.of(9, 0)),
                new StudyPeriod(4, "SANG", java.time.LocalTime.of(9, 10), java.time.LocalTime.of(10, 0)),
                new StudyPeriod(5, "SANG", java.time.LocalTime.of(10, 0), java.time.LocalTime.of(10, 50)),
                new StudyPeriod(6, "SANG", java.time.LocalTime.of(10, 50), java.time.LocalTime.of(11, 40)),
                // Chiều
                new StudyPeriod(7, "CHIEU", java.time.LocalTime.of(12, 30), java.time.LocalTime.of(13, 20)),
                new StudyPeriod(8, "CHIEU", java.time.LocalTime.of(13, 20), java.time.LocalTime.of(14, 10)),
                new StudyPeriod(9, "CHIEU", java.time.LocalTime.of(14, 10), java.time.LocalTime.of(15, 0)),
                new StudyPeriod(10, "CHIEU", java.time.LocalTime.of(15, 10), java.time.LocalTime.of(16, 0)),
                new StudyPeriod(11, "CHIEU", java.time.LocalTime.of(16, 0), java.time.LocalTime.of(16, 50)),
                new StudyPeriod(12, "CHIEU", java.time.LocalTime.of(16, 50), java.time.LocalTime.of(17, 40)),
                // Tối
                new StudyPeriod(13, "TOI", java.time.LocalTime.of(18, 0), java.time.LocalTime.of(18, 50)),
                new StudyPeriod(14, "TOI", java.time.LocalTime.of(18, 50), java.time.LocalTime.of(19, 40)),
                new StudyPeriod(15, "TOI", java.time.LocalTime.of(19, 50), java.time.LocalTime.of(20, 40)),
                new StudyPeriod(16, "TOI", java.time.LocalTime.of(20, 40), java.time.LocalTime.of(21, 30))
        );
        studyPeriodRepository.saveAll(periods);
        log.info("[DataInitializer] Seeded 16 study periods (Sáng 1-6, Chiều 7-12, Tối 13-16).");
    }

    private void seedLessonsForCourseIfEmpty(Course course, LocalDate firstDate, int startPeriod) {
        if (course == null || course.getId() == null) return;
        if (courseLessonRepository.countByCourseId(course.getId()) > 0) return;
        int total = course.getTotalSessions();
        List<CourseLesson> lessons = new ArrayList<>();
        for (int i = 0; i < total; i++) {
            lessons.add(new CourseLesson(course, i + 1, firstDate.plusWeeks(i), 3, startPeriod));
        }
        courseLessonRepository.saveAll(lessons);
    }
}
