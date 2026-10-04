package com.example.attendance.config;

import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.User;
import com.example.attendance.repository.ClassGroupRepository;
import com.example.attendance.repository.CourseRepository;
import com.example.attendance.repository.StudentEnrollmentRepository;
import com.example.attendance.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final ClassGroupRepository classGroupRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final com.example.attendance.repository.SemesterRepository semesterRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(JdbcTemplate jdbcTemplate,
                           UserRepository userRepository,
                           CourseRepository courseRepository,
                           ClassGroupRepository classGroupRepository,
                           StudentEnrollmentRepository studentEnrollmentRepository,
                           com.example.attendance.repository.SemesterRepository semesterRepository,
                           PasswordEncoder passwordEncoder) {
        this.jdbcTemplate = jdbcTemplate;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.classGroupRepository = classGroupRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.semesterRepository = semesterRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        try {
            try {
                jdbcTemplate.execute("ALTER TABLE student_enrollments ADD COLUMN IF NOT EXISTS exam_banned BOOLEAN DEFAULT FALSE;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(20) DEFAULT 'Nam';");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS dob DATE;");
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS total_sessions INT NOT NULL DEFAULT 15;");
                jdbcTemplate.execute("ALTER TABLE class_groups ADD COLUMN IF NOT EXISTS status BOOLEAN DEFAULT TRUE;");
                jdbcTemplate.execute("ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS note VARCHAR(255);");
            } catch (Exception ex) {
                log.warn("[POSTGRES DDL] Column check note: {}", ex.getMessage());
            }

            // Only seed data if database is completely empty (no users exist)
            long userCount = userRepository.count();
            if (userCount > 0) {
                log.info("[DataInitializer] Database already initialized (found {} users). Skipping seeding.", userCount);
                return;
            }

            log.info("[DataInitializer] Database is empty. Seeding initial data...");

            // 0. Initialize Semesters
            com.example.attendance.entity.Semester sem2 = semesterRepository.findByName("HK2-2026").orElseGet(() ->
                    semesterRepository.save(new com.example.attendance.entity.Semester("HK2-2026", java.time.LocalDate.of(2026, 6, 1), java.time.LocalDate.of(2026, 10, 15)))
            );

            // 1. Initialize Users (Admin, Lecturer, 48 Students)
            User admin = userRepository.save(new User("Admin System", "admin@attendance.com", passwordEncoder.encode("admin123"), Role.ADMIN, "Nam"));
            User lecturer = userRepository.save(new User("TS. Nguyễn Văn A", "lecturer@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER, "Nam"));

            // 2. Initialize Course & Class Groups
            Course course1 = courseRepository.save(new Course("Lập Trình Web Nâng Cao", "DHKTPM16", sem2));
            ClassGroup classA = classGroupRepository.save(new ClassGroup(course1, "DHKTPM16A", lecturer));
            ClassGroup classB = classGroupRepository.save(new ClassGroup(course1, "DHKTPM16B", lecturer));

            // 3. Initialize 48 Students and Enroll them into Class Groups
            String[] hoNames = {"Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Nghô", "Dương", "Lý"};
            String[] demNames = {"Văn", "Thị", "Hoàng", "Minh", "Thanh", "Gia", "Bích", "Quốc", "Phương", "Anh", "Đức", "Tấn"};
            String[] tenNames = {"An", "Bình", "Cường", "Đức", "Em", "Phúc", "Giang", "Hùng", "Yến", "Khoa", "Lâm", "Nam", "Oanh", "Phong", "Quân", "Sơn", "Tú", "Uyên", "Vinh", "Xuân"};

            List<User> students = new ArrayList<>();
            for (int i = 1; i <= 48; i++) {
                String email = "student" + i + "@attendance.com";
                String name = hoNames[i % hoNames.length] + " " + demNames[i % demNames.length] + " " + tenNames[i % tenNames.length];
                String gender = (i % 2 == 0) ? "Nữ" : "Nam";
                User student = userRepository.save(new User(name, email, passwordEncoder.encode("student123"), Role.STUDENT, gender));
                students.add(student);
            }

            // Enroll all 48 students into Class A, and first 24 into Class B
            for (int i = 0; i < students.size(); i++) {
                User st = students.get(i);
                StudentEnrollment enrollment = new StudentEnrollment(classA, st);
                if (i == 2 || i == 12 || i == 25) {
                    enrollment.setExamBanned(true);
                }
                studentEnrollmentRepository.save(enrollment);

                if (i < 24) {
                    studentEnrollmentRepository.save(new StudentEnrollment(classB, st));
                }
            }

            log.info("Initialized 48 students and enrolled them into class groups successfully.");
        } catch (Exception e) {
            log.error("Failed to check database tables or seed data: {}", e.getMessage(), e);
        }
    }
}
