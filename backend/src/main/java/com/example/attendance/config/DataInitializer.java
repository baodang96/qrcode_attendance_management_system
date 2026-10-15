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
import java.util.List;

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
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(JdbcTemplate jdbcTemplate,
                           UserRepository userRepository,
                           CourseRepository courseRepository,
                           ClassGroupRepository classGroupRepository,
                           DepartmentRepository departmentRepository,
                           SubjectRepository subjectRepository,
                           StudentEnrollmentRepository studentEnrollmentRepository,
                           SemesterRepository semesterRepository,
                           PasswordEncoder passwordEncoder) {
        this.jdbcTemplate = jdbcTemplate;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.classGroupRepository = classGroupRepository;
        this.departmentRepository = departmentRepository;
        this.subjectRepository = subjectRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.semesterRepository = semesterRepository;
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
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS subject_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS lecturer_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE student_enrollments ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                jdbcTemplate.execute("ALTER TABLE attendance_score_configs ADD COLUMN IF NOT EXISTS course_id VARCHAR(36);");
                try {
                    jdbcTemplate.execute("SELECT setval(pg_get_serial_sequence('semesters', 'id'), COALESCE((SELECT MAX(id) FROM semesters), 1) + 1);");
                } catch (Exception seqEx) {
                    log.warn("[POSTGRES DDL] Semester sequence note: {}", seqEx.getMessage());
                }
            } catch (Exception ex) {
                log.warn("[POSTGRES DDL] Column check note: {}", ex.getMessage());
            }

            // Sync any existing courses without subject or active status
            Department defaultDept = departmentRepository.findByCode("CNTT").orElseGet(() ->
                    departmentRepository.save(new Department("CNTT", "Khoa Công Nghệ Thông Tin")));

            Subject defaultSubject = subjectRepository.findByCode("CS201")
                    .or(() -> subjectRepository.findByCode("4203001"))
                    .or(() -> subjectRepository.findAll().stream().findFirst())
                    .orElseGet(() -> subjectRepository.save(new Subject("CS201", "Lập Trình Web (Java Spring)", defaultDept, 3)));

            // 0. Initialize Semesters
            Semester semExpired = semesterRepository.findByName("HK1-2025").orElse(null);
            if (semExpired == null) {
                try {
                    semExpired = semesterRepository.save(new Semester("HK1-2025", LocalDate.of(2025, 1, 5), LocalDate.of(2025, 5, 30)));
                } catch (Exception ex) {
                    log.warn("Semester HK1-2025 save note: {}", ex.getMessage());
                    semExpired = semesterRepository.findByName("HK1-2025").orElse(null);
                }
            }

            Semester sem2 = semesterRepository.findByName("HK2-2026").orElse(null);
            if (sem2 == null) {
                try {
                    sem2 = semesterRepository.save(new Semester("HK2-2026", LocalDate.of(2026, 6, 1), LocalDate.of(2026, 10, 15)));
                } catch (Exception ex) {
                    log.warn("Semester HK2-2026 save note: {}", ex.getMessage());
                    sem2 = semesterRepository.findByName("HK2-2026").orElse(null);
                }
            }

            // Seed nominal classes (Lớp danh nghĩa)
            ClassGroup nominalA = classGroupRepository.findByName("DHKTPM17A").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17A", defaultDept)));
            ClassGroup nominalB = classGroupRepository.findByName("DHKTPM17B").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17B", defaultDept)));

            // Only seed users and initial courses if database is empty
            long userCount = userRepository.count();
            if (userCount > 0) {
                // Ensure existing student users have nominal classes assigned if missing
                List<User> existingStudents = userRepository.findByRole(Role.STUDENT);
                for (int i = 0; i < existingStudents.size(); i++) {
                    User s = existingStudents.get(i);
                    if (s.getClassGroup() == null) {
                        s.setClassGroup(i % 2 == 0 ? nominalA : nominalB);
                        userRepository.save(s);
                    }
                }
                log.info("[DataInitializer] Database already initialized (found {} users).", userCount);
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
            courseRepository.save(expiredCourse);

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
}
