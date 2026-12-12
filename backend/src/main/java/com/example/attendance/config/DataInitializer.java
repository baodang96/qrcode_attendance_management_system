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

/**
 * Thành phần tự động chạy sau khi ứng dụng khởi động để đồng bộ cấu trúc bảng cơ sở dữ liệu
 * và khởi tạo dữ liệu mẫu ban đầu (tiết học, khoa, môn học, học kỳ, lớp danh nghĩa, tài khoản, lớp học phần).
 *
 * @author baodang96
 */
@Component
public class DataInitializer implements CommandLineRunner {

    // Đối tượng ghi log phục vụ theo dõi tiến trình kiểm tra bảng và khởi tạo dữ liệu mẫu
    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    // Công cụ thực thi trực tiếp các câu lệnh SQL DDL để bổ sung cột còn thiếu và đồng bộ sequence trên PostgreSQL
    private final JdbcTemplate jdbcTemplate;
    // Repository thao tác truy vấn và lưu trữ thực thể người dùng (Admin, Giảng viên, Sinh viên)
    private final UserRepository userRepository;
    // Repository thao tác truy vấn và lưu trữ thực thể lớp học phần (Course)
    private final CourseRepository courseRepository;
    // Repository thao tác truy vấn và lưu trữ thực thể lớp sinh viên danh nghĩa (ClassGroup)
    private final ClassGroupRepository classGroupRepository;
    // Repository thao tác truy vấn và lưu trữ thực thể khoa quản lý chuyên môn (Department)
    private final DepartmentRepository departmentRepository;
    // Repository thao tác truy vấn và lưu trữ thực thể môn học (Subject)
    private final SubjectRepository subjectRepository;
    // Repository thao tác truy vấn và lưu trữ thông tin đăng ký học phần của sinh viên (StudentEnrollment)
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    // Repository thao tác truy vấn và lưu trữ thực thể học kỳ (Semester)
    private final SemesterRepository semesterRepository;
    // Repository thao tác truy vấn và lưu trữ danh mục khung giờ các tiết học chuẩn trong ngày (StudyPeriod)
    private final StudyPeriodRepository studyPeriodRepository;
    // Repository thao tác truy vấn và lưu trữ lịch các buổi học dự kiến của từng lớp học phần (CourseLesson)
    private final CourseLessonRepository courseLessonRepository;
    // Bộ mã hóa mật khẩu dùng để băm mật khẩu mặc định khi tạo mới các tài khoản mẫu
    private final PasswordEncoder passwordEncoder;

    /**
     * Hàm khởi tạo DataInitializer và tiêm (inject) đầy đủ các dependency cần thiết từ Spring IoC Container.
     * Gán từng đối tượng repository, JdbcTemplate và PasswordEncoder vào các thuộc tính thành viên tương ứng của lớp.
     *
     * @param jdbcTemplate                Đối tượng thực thi câu lệnh SQL trực tiếp
     * @param userRepository              Repository quản lý dữ liệu người dùng
     * @param courseRepository            Repository quản lý dữ liệu lớp học phần
     * @param classGroupRepository        Repository quản lý dữ liệu lớp danh nghĩa
     * @param departmentRepository        Repository quản lý dữ liệu khoa
     * @param subjectRepository           Repository quản lý dữ liệu môn học
     * @param studentEnrollmentRepository Repository quản lý đăng ký lớp học phần của sinh viên
     * @param semesterRepository          Repository quản lý dữ liệu học kỳ
     * @param studyPeriodRepository       Repository quản lý khung giờ tiết học
     * @param courseLessonRepository      Repository quản lý danh sách buổi học của lớp học phần
     * @param passwordEncoder             Bộ mã hóa mật khẩu người dùng
     * @author baodang96
     */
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

    /**
     * Thực thi quy trình kiểm tra cấu trúc cơ sở dữ liệu và nạp dữ liệu nền ngay khi ứng dụng khởi chạy xong.
     * Cách hoạt động:
     * 1. Chạy các lệnh ALTER TABLE ADD COLUMN IF NOT EXISTS để đảm bảo lược đồ bảng tương thích ngược và cập nhật sequence cho bảng semesters.
     * 2. Gọi hàm khởi tạo 16 khung giờ tiết học chuẩn trong ngày.
     * 3. Đảm bảo tồn tại khoa mặc định (CNTT), môn học mặc định (CS201), các học kỳ và các lớp danh nghĩa (DHKTPM17A, DHKTPM17B).
     * 4. Nếu bảng users đã có dữ liệu thì chỉ rà soát bổ sung lớp danh nghĩa và mã số sinh viên cho các tài khoản sinh viên hiện hữu rồi kết thúc.
     * 5. Nếu cơ sở dữ liệu trống thì khởi tạo mới tài khoản Admin, Giảng viên, các lớp học phần mẫu, lịch buổi học, 48 sinh viên và đăng ký sinh viên vào lớp học phần.
     *
     * @param args Danh sách tham số dòng lệnh truyền vào từ Spring Boot khi khởi động
     * @author baodang96
     */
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
            // Khoa mặc định (Khoa Công Nghệ Thông Tin) được lấy từ DB hoặc tạo mới nếu chưa tồn tại
            Department defaultDept = departmentRepository.findByCode("CNTT").orElseGet(() ->
                    departmentRepository.save(new Department("CNTT", "Khoa Công Nghệ Thông Tin")));

            // Môn học mặc định dùng để gắn cho các lớp học phần mẫu, ưu tiên tìm theo mã CS201, 4203001 hoặc tạo mới
            Subject defaultSubject = subjectRepository.findByCode("CS201")
                    .or(() -> subjectRepository.findByCode("4203001"))
                    .or(() -> subjectRepository.findAll().stream().findFirst())
                    .orElseGet(() -> subjectRepository.save(new Subject("CS201", "Lập Trình Web (Java Spring)", defaultDept, 3)));

            // 0. Initialize Semesters if none exist
            // Biến lưu học kỳ cũ đã kết thúc (HK1-2025-2026) để phục vụ kiểm thử chế độ chỉ đọc (read-only)
            Semester semExpired = null;
            // Biến lưu học kỳ hiện hành (HK1-2026-2027) dùng cho các lớp học phần đang hoạt động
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
            // Lớp sinh viên danh nghĩa DHKTPM17A thuộc khoa mặc định
            ClassGroup nominalA = classGroupRepository.findByName("DHKTPM17A").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17A", defaultDept)));
            // Lớp sinh viên danh nghĩa DHKTPM17B thuộc khoa mặc định
            ClassGroup nominalB = classGroupRepository.findByName("DHKTPM17B").orElseGet(() ->
                    classGroupRepository.save(new ClassGroup("DHKTPM17B", defaultDept)));

            // Only seed users and initial courses if database is empty
            // Tổng số lượng người dùng hiện có trong cơ sở dữ liệu để kiểm tra xem DB đã từng được khởi tạo hay chưa
            long userCount = userRepository.count();
            if (userCount > 0) {
                // Ensure existing student users have nominal classes assigned if missing and studentCode is set
                // Danh sách tất cả người dùng có vai trò sinh viên hiện có trong cơ sở dữ liệu
                List<User> existingStudents = userRepository.findByRole(Role.STUDENT);
                // Mảng danh sách các địa chỉ email sinh viên mẫu dùng để ánh xạ sang mã số sinh viên chuẩn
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
                // Bản đồ tra cứu nhanh từ địa chỉ email mẫu sang mã số sinh viên định dạng SV2025xxx
                Map<String, String> emailToCodeMap = new HashMap<>();
                // Biến chạy i dùng để duyệt qua mảng sampleEmails và sinh mã sinh viên theo thứ tự
                for (int i = 0; i < sampleEmails.length; i++) {
                    emailToCodeMap.put(sampleEmails[i], String.format("SV2025%03d", i + 1));
                }

                // Biến chạy i dùng để duyệt qua danh sách sinh viên hiện có nhằm bổ sung lớp danh nghĩa và mã sinh viên
                for (int i = 0; i < existingStudents.size(); i++) {
                    // Đối tượng sinh viên thứ i đang được kiểm tra và cập nhật thông tin
                    User s = existingStudents.get(i);
                    // Cờ đánh dấu sinh viên hiện tại có thay đổi dữ liệu cần lưu lại vào cơ sở dữ liệu hay không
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
                            // Chuỗi chữ số trích xuất từ địa chỉ email dạng student<số>@... để tạo mã số sinh viên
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
                // Đảm bảo tất cả người dùng hiện có đều được gán khoa/viện trực thuộc (mặc định CNTT nếu chưa có)
                List<User> allExistingUsers = userRepository.findAll();
                for (User existingUser : allExistingUsers) {
                    if (existingUser.getDepartment() == null) {
                        Department deptToAssign = (existingUser.getClassGroup() != null && existingUser.getClassGroup().getDepartment() != null)
                                ? existingUser.getClassGroup().getDepartment()
                                : defaultDept;
                        existingUser.setDepartment(deptToAssign);
                        userRepository.save(existingUser);
                    }
                }
                log.info("[DataInitializer] Database already initialized (found {} users). Updated student codes and departments.", userCount);
                return;
            }

            log.info("[DataInitializer] Database is empty. Seeding initial data...");

            // 1. Initialize Users (Admin, Lecturer, 48 Students)
            // Tài khoản Quản trị viên hệ thống mặc định được khởi tạo ban đầu
            User adminUser = new User("Admin System", "admin@attendance.com", passwordEncoder.encode("admin123"), Role.ADMIN, "Nam");
            adminUser.setDepartment(defaultDept);
            User admin = userRepository.save(adminUser);
            // Tài khoản Giảng viên mẫu mặc định dùng để phụ trách các lớp học phần khởi tạo
            User lecturerUser = new User("TS. Nguyễn Văn A", "lecturer@attendance.com", passwordEncoder.encode("lecturer123"), Role.LECTURER, "Nam");
            lecturerUser.setDepartment(defaultDept);
            User lecturer = userRepository.save(lecturerUser);

            // 2. Initialize Course Sections (Học phần / Lớp học phần)
            // Lớp học phần mẫu thứ nhất (DHKTPM17A - Nhóm 1) thuộc học kỳ hiện hành với 15 buổi học
            Course course1 = courseRepository.save(new Course(defaultSubject, "DHKTPM17A - Nhóm 1", sem2, lecturer, 15));
            // Lớp học phần mẫu thứ hai (DHKTPM17B - Nhóm 1) thuộc học kỳ hiện hành với 15 buổi học
            Course course2 = courseRepository.save(new Course(defaultSubject, "DHKTPM17B - Nhóm 1", sem2, lecturer, 15));

            // Expired course to test read-only feature
            // Lớp học phần thuộc học kỳ cũ đã đóng (isActive = false) dùng để kiểm thử tính năng chỉ xem
            Course expiredCourse = new Course(defaultSubject, "DHKTPM16A - Nhóm 1", semExpired, lecturer, 15);
            expiredCourse.setIsActive(false);
            expiredCourse = courseRepository.save(expiredCourse);

            // Seed default lessons for initial courses
            seedLessonsForCourseIfEmpty(course1, LocalDate.of(2026, 8, 10), 1);
            seedLessonsForCourseIfEmpty(course2, LocalDate.of(2026, 8, 11), 7);
            seedLessonsForCourseIfEmpty(expiredCourse, LocalDate.of(2025, 8, 10), 1);

            // 3. Initialize 48 Students and assign nominal classes
            // Mảng danh sách các họ phổ biến tiếng Việt dùng để ghép ngẫu nhiên họ tên sinh viên mẫu
            String[] hoNames = {"Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"};
            // Mảng danh sách các tên đệm phổ biến dùng để ghép họ tên sinh viên mẫu
            String[] demNames = {"Văn", "Thị", "Hoàng", "Minh", "Thanh", "Gia", "Bích", "Quốc", "Phương", "Anh", "Đức", "Tấn"};
            // Mảng danh sách các tên gọi chính dùng để ghép họ tên sinh viên mẫu
            String[] tenNames = {"An", "Bình", "Cường", "Đức", "Em", "Phúc", "Giang", "Hùng", "Yến", "Khoa", "Lâm", "Nam", "Oanh", "Phong", "Quân", "Sơn", "Tú", "Uyên", "Vinh", "Xuân"};

            // Danh sách lưu trữ 48 thực thể sinh viên vừa tạo để tiếp tục thực hiện đăng ký vào lớp học phần
            List<User> students = new ArrayList<>();
            // Biến chạy i từ 1 đến 48 dùng để sinh tuần tự 48 tài khoản sinh viên mẫu
            for (int i = 1; i <= 48; i++) {
                // Địa chỉ email đăng nhập của sinh viên thứ i
                String email = "student" + i + "@attendance.com";
                // Họ và tên đầy đủ của sinh viên thứ i được ghép từ mảng họ, đệm và tên
                String name = hoNames[i % hoNames.length] + " " + demNames[i % demNames.length] + " " + tenNames[i % tenNames.length];
                // Giới tính của sinh viên (chẵn là Nữ, lẻ là Nam)
                String gender = (i % 2 == 0) ? "Nữ" : "Nam";
                // Đối tượng thực thể người dùng sinh viên mới khởi tạo kèm mật khẩu đã băm
                User student = new User(name, email, passwordEncoder.encode("student123"), Role.STUDENT, gender);
                student.setStudentCode(String.format("SV2025%03d", i));
                student.setClassGroup(i % 2 == 0 ? nominalA : nominalB);
                student.setDepartment(defaultDept);
                student = userRepository.save(student);
                students.add(student);
            }

            // Enroll students into course sections
            // Biến chạy i duyệt qua danh sách 48 sinh viên để ghi danh vào các lớp học phần mẫu
            for (int i = 0; i < students.size(); i++) {
                // Sinh viên thứ i lấy ra từ danh sách đã khởi tạo
                User st = students.get(i);
                // Bản ghi đăng ký học phần của sinh viên hiện tại vào lớp course1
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

    /**
     * Khởi tạo danh mục 16 khung giờ tiết học tiêu chuẩn trong ngày (Sáng tiết 1-6, Chiều tiết 7-12, Tối tiết 13-16).
     * Kiểm tra số lượng bản ghi hiện có trong bảng study_periods; nếu đã đủ từ 16 tiết trở lên thì bỏ qua,
     * ngược lại tạo danh sách 16 tiết học kèm giờ bắt đầu - giờ kết thúc cụ thể và lưu hàng loạt vào cơ sở dữ liệu.
     *
     * @author baodang96
     */
    private void seedStudyPeriods() {
        if (studyPeriodRepository.count() >= 16) return;
        // Danh sách cố định gồm 16 khung giờ tiết học chuẩn chia theo 3 buổi Sáng, Chiều và Tối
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

    /**
     * Sinh tự động danh sách các buổi học hàng tuần (mỗi buổi 3 tiết) cho một lớp học phần nếu lớp đó chưa có lịch buổi học nào.
     * Kiểm tra tính hợp lệ của đối tượng course và đếm số buổi học hiện có; nếu bằng 0 thì lặp theo tổng số buổi của học phần,
     * cộng lùi từng tuần tính từ ngày học đầu tiên (firstDate) và lưu toàn bộ danh sách CourseLesson vào cơ sở dữ liệu.
     *
     * @param course      Đối tượng lớp học phần cần khởi tạo lịch các buổi học
     * @param firstDate   Ngày diễn ra buổi học đầu tiên của lớp học phần
     * @param startPeriod Tiết bắt đầu trong ngày của mỗi buổi học (ví dụ tiết 1 hoặc tiết 7)
     * @author baodang96
     */
    private void seedLessonsForCourseIfEmpty(Course course, LocalDate firstDate, int startPeriod) {
        if (course == null || course.getId() == null) return;
        if (courseLessonRepository.countByCourseId(course.getId()) > 0) return;
        // Tổng số buổi học của lớp học phần cần được sinh lịch
        int total = course.getTotalSessions();
        // Danh sách tạm lưu các đối tượng buổi học (CourseLesson) trước khi lưu hàng loạt xuống DB
        List<CourseLesson> lessons = new ArrayList<>();
        // Biến chạy i từ 0 đến total - 1 để tính thứ tự buổi học và ngày học cách nhau mỗi tuần
        for (int i = 0; i < total; i++) {
            lessons.add(new CourseLesson(course, i + 1, firstDate.plusWeeks(i), 3, startPeriod));
        }
        courseLessonRepository.saveAll(lessons);
    }
}
