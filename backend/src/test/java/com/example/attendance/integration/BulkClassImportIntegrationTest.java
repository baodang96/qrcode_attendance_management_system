package com.example.attendance.integration;

import com.example.attendance.config.DataInitializer;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.security.JwtTokenProvider;
import com.example.attendance.service.CourseLessonService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Kiểm thử tích hợp cho chức năng khởi tạo hàng loạt lớp học phần (POST /api/admin/class-groups/bulk).
 * Không gắn @Transactional ở cấp lớp test để kiểm chứng rollback giao dịch thật trên cơ sở dữ liệu H2.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(BulkClassImportIntegrationTest.NoOpStartupTestConfig.class)
@TestPropertySource(properties = {
        "spring.main.allow-bean-definition-overriding=true",
        "SERVER_PORT=0",
        "JWT_SECRET=dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjZfZm9yX3Rlc3Rpbmc=",
        "JWT_EXPIRATION_MS=86400000",
        "QR_DEFAULT_DURATION_MINUTES=15",
        "CORS_ALLOWED_ORIGINS=*",
        "app.firebase.credentials-path=nonexistent-firebase-test.json"
})
class BulkClassImportIntegrationTest {

    @TestConfiguration
    static class NoOpStartupTestConfig {
        @Bean
        @Primary
        public DataInitializer dataInitializer() {
            return new DataInitializer(null, null, null, null, null, null, null, null, null, null, null) {
                @Override
                public void run(String... args) {
                    // Không nạp dữ liệu mẫu tự động trong môi trường kiểm thử
                }
            };
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;

    @Autowired private UserRepository userRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private SemesterRepository semesterRepository;
    @Autowired private ClassGroupRepository classGroupRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private CourseLessonRepository courseLessonRepository;
    @Autowired private ClassSessionRepository classSessionRepository;
    @Autowired private StudentEnrollmentRepository studentEnrollmentRepository;
    @Autowired private AttendanceRecordRepository attendanceRecordRepository;

    private User admin;
    private User lecturer;
    private User studentUser;
    private Subject subject;
    private Semester semester;
    private LocalDate baseDate;

    @BeforeEach
    void setUp() {
        cleanAll();
        admin = saveUser("Admin Test", "admin.bulk@test.com", Role.ADMIN, null);
        lecturer = saveUser("GV Test", "gv.bulk@test.com", Role.LECTURER, "GV01");
        studentUser = saveUser("SV Test", "sv.caller@test.com", Role.STUDENT, "SV00");

        Department dept = departmentRepository.saveAndFlush(new Department("CNTT", "Khoa CNTT"));
        subject = subjectRepository.saveAndFlush(new Subject("CS205", "Công Nghệ Phần Mềm", dept, 3));
        baseDate = LocalDate.now(CourseLessonService.VN_ZONE);
        semester = semesterRepository.saveAndFlush(
                new Semester("HK1-2027", baseDate.minusDays(10), baseDate.plusMonths(4))
        );
    }

    @AfterEach
    void tearDown() {
        cleanAll();
    }

    private void cleanAll() {
        attendanceRecordRepository.deleteAll();
        classSessionRepository.deleteAll();
        courseLessonRepository.deleteAll();
        studentEnrollmentRepository.deleteAll();
        courseRepository.deleteAll();
        subjectRepository.deleteAll();
        departmentRepository.deleteAll();
        semesterRepository.deleteAll();
        userRepository.deleteAll();
        classGroupRepository.deleteAll();
    }

    private User saveUser(String name, String email, Role role, String code) {
        User u = new User(name, email, passwordEncoder.encode("123456"), role, "Nam");
        u.setStudentCode(code);
        u.setStatus(true);
        return userRepository.saveAndFlush(u);
    }

    private String bearer(User user) {
        return "Bearer " + jwtTokenProvider.generateToken(user.getId().toString(), user.getEmail(), user.getRole().name());
    }

    private List<Map<String, Object>> validLessons(int count) {
        return validLessons(count, 1);
    }

    private List<Map<String, Object>> validLessons(int count, int startPeriod) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("lessonDate", baseDate.plusDays(i * 7L + 1).toString());
            m.put("startPeriod", startPeriod);
            m.put("numPeriods", 3);
            list.add(m);
        }
        return list;
    }

    private Map<String, Object> classItem(String name, Long subjectId, Long lecturerId, int sessions, int periods,
                                          List<Map<String, Object>> lessons, List<Map<String, Object>> students) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("name", name);
        item.put("subjectId", subjectId);
        item.put("lecturerId", lecturerId);
        item.put("totalSessions", sessions);
        item.put("totalPeriods", periods);
        item.put("lessons", lessons);
        if (students != null) {
            item.put("students", students);
        }
        return item;
    }

    private Map<String, Object> studentDto(String sid, String name, String email, String nominal) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("studentId", sid);
        m.put("name", name);
        m.put("email", email);
        m.put("gender", "Nam");
        m.put("classGroupName", nominal);
        return m;
    }

    @Test
    @DisplayName("1. Tạo hàng loạt thành công: lớp 1 có lịch + SV, lớp 2 có lịch không SV, mã lớp không trùng")
    void bulkCreate_successWithOptionalStudents() throws Exception {
        Map<String, Object> c1 = classItem(
                "DHKTPM18A - Nhóm 1", subject.getId(), lecturer.getId(), 2, 6, validLessons(2),
                List.of(
                        studentDto("SV101", "Nguyễn Văn A", "sv101@student.iuh.edu.vn", "DHKTPM18A"),
                        studentDto("SV102", "Trần Thị B", "sv102@student.iuh.edu.vn", "DHKTPM18A")
                )
        );
        Map<String, Object> c2 = classItem(
                "DHKTPM18B - Nhóm 2", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 4), null
        );

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(200, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(2, json.get("createdCount").asInt());
        assertEquals(4, json.get("totalLessons").asInt());
        assertEquals(2, json.get("totalStudentsEnrolled").asInt());
        assertEquals(2, json.get("totalAccountsCreated").asInt());

        List<Course> savedCourses = courseRepository.findAll();
        assertEquals(2, savedCourses.size());
        assertNotEquals(savedCourses.get(0).getCode(), savedCourses.get(1).getCode());
        assertEquals(4, courseLessonRepository.count());
        assertEquals(2, studentEnrollmentRepository.count());
        assertTrue(userRepository.existsByEmail("sv101@student.iuh.edu.vn"));
        assertTrue(userRepository.existsByEmail("sv102@student.iuh.edu.vn"));
    }

    @Test
    @DisplayName("2. Trùng tên lớp trong cùng lô -> HTTP 400 kèm rowErrors, DB không tạo lớp nào")
    void bulkCreate_duplicateNameInBatch_returnsRowErrorAndCreatesNothing() throws Exception {
        Map<String, Object> c1 = classItem("DHKTPM18A - Nhóm 1", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);
        Map<String, Object> c2 = classItem("  dhktpm18a - nhóm 1 ", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertTrue(json.has("rowErrors"));
        assertEquals(1, json.get("rowErrors").size());
        assertEquals(1, json.get("rowErrors").get(0).get("index").asInt());
        assertEquals(0, courseRepository.count());
        assertEquals(0, courseLessonRepository.count());
    }

    @Test
    @DisplayName("3. Trùng tên lớp với lớp đã có trong DB -> HTTP 400 kèm rowErrors, không thêm lớp mới")
    void bulkCreate_duplicateNameInDb_returnsRowError() throws Exception {
        courseRepository.saveAndFlush(new Course(subject, "DHKTPM18A - Nhóm 1", "CS205-01", semester, lecturer, 2));

        Map<String, Object> c1 = classItem("DHKTPM18A - Nhóm 2", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);
        Map<String, Object> c2 = classItem("DHKTPM18A - Nhóm 1", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(1, json.get("rowErrors").get(0).get("index").asInt());
        assertEquals(1, courseRepository.count());
    }

    @Test
    @DisplayName("4. Môn học / Giảng viên không hợp lệ (hoặc không phải LECTURER) -> HTTP 400, không tạo GV ảo")
    void bulkCreate_invalidSubjectOrLecturer_returnsRowErrors() throws Exception {
        long userCountBefore = userRepository.count();

        Map<String, Object> c1 = classItem("Lớp sai môn", 999999L, lecturer.getId(), 2, 6, validLessons(2), null);
        Map<String, Object> c2 = classItem("Lớp sai GV", subject.getId(), studentUser.getId(), 2, 6, validLessons(2), null);

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(2, json.get("rowErrors").size());
        assertEquals(0, courseRepository.count());
        assertEquals(userCountBefore, userRepository.count());
    }

    @Test
    @DisplayName("5. Pre-validation gom lỗi lịch học của nhiều hàng cùng lúc trước khi ghi DB")
    void bulkCreate_multipleScheduleErrors_returnsAllRowErrors() throws Exception {
        List<Map<String, Object>> badLessons1 = List.of(
                Map.of("lessonDate", baseDate.plusDays(1).toString(), "startPeriod", 1, "numPeriods", 2),
                Map.of("lessonDate", baseDate.plusDays(8).toString(), "startPeriod", 1, "numPeriods", 2)
        );
        List<Map<String, Object>> badLessons2 = List.of(
                Map.of("lessonDate", baseDate.plusDays(2).toString(), "startPeriod", 5, "numPeriods", 3), // vắt ca 5-7
                Map.of("lessonDate", baseDate.plusDays(9).toString(), "startPeriod", 1, "numPeriods", 3)
        );

        Map<String, Object> c0 = classItem("Lớp 0 Hợp Lệ", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);
        Map<String, Object> c1 = classItem("Lớp 1 Sai Tổng Tiết", subject.getId(), lecturer.getId(), 2, 6, badLessons1, null);
        Map<String, Object> c2 = classItem("Lớp 2 Vắt Ca", subject.getId(), lecturer.getId(), 2, 6, badLessons2, null);

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c0, c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(2, json.get("rowErrors").size());
        assertEquals(1, json.get("rowErrors").get(0).get("index").asInt());
        assertEquals(2, json.get("rowErrors").get(1).get("index").asInt());
        assertEquals(0, courseRepository.count());
    }

    @Test
    @DisplayName("5b. Rollback thật giữa transaction: lớp 1 hợp lệ (có lịch + SV mới), lớp 2 lỗi ghi danh ADMIN -> rollback toàn bộ lớp 1")
    void bulkCreate_secondClassFailsDuringEnrollment_rollsBackFirstClassAndStudents() throws Exception {
        long coursesBefore = courseRepository.count();
        long lessonsBefore = courseLessonRepository.count();
        long enrollmentsBefore = studentEnrollmentRepository.count();
        long usersBefore = userRepository.count();
        String adminOriginalName = admin.getName();

        Map<String, Object> c1 = classItem(
                "Lớp 1 Hợp Lệ", subject.getId(), lecturer.getId(), 2, 6, validLessons(2),
                List.of(studentDto("SV999", "Nguyễn Rollback", "rollback.sv@student.iuh.edu.vn", "DHKTPM18C"))
        );

        // Lớp 2 qua pre-validation nhưng chứa email của ADMIN -> fail trong enrollStudentsForBulkCourse sau khi Lớp 1 đã lưu
        Map<String, Object> c2 = classItem(
                "Lớp 2 Chứa Email Admin", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 4),
                List.of(studentDto("SV888", "Fake Admin", admin.getEmail(), "DHKTPM18C"))
        );

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(1, json.get("rowErrors").get(0).get("index").asInt());

        assertEquals(coursesBefore, courseRepository.count(), "Lớp 1 phải được rollback");
        assertEquals(lessonsBefore, courseLessonRepository.count(), "Các buổi học của lớp 1 phải được rollback");
        assertEquals(enrollmentsBefore, studentEnrollmentRepository.count(), "Ghi danh của lớp 1 phải được rollback");
        assertEquals(usersBefore, userRepository.count(), "Tài khoản SV mới của lớp 1 phải được rollback");
        assertFalse(userRepository.existsByEmail("rollback.sv@student.iuh.edu.vn"));

        User reloadedAdmin = userRepository.findById(admin.getId()).orElseThrow();
        assertEquals(Role.ADMIN, reloadedAdmin.getRole());
        assertEquals(adminOriginalName, reloadedAdmin.getName());
    }

    @Test
    @DisplayName("8. Numeric studentId trùng ID Admin nhưng email mới -> tạo SV mới, KHÔNG ghi đè hay ghi danh Admin")
    void bulkCreate_numericStudentIdMatchesAdminPrimaryKey_doesNotCorruptAdmin() throws Exception {
        String adminOriginalName = admin.getName();
        String adminOriginalCode = admin.getStudentCode();
        Map<String, Object> c1 = classItem(
                "Lớp Numeric ID", subject.getId(), lecturer.getId(), 2, 6, validLessons(2),
                List.of(studentDto(String.valueOf(admin.getId()), "Sinh Viên Mới", "new.numeric.sv@student.iuh.edu.vn", "DHKTPM18A"))
        );

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1));
        MvcResult res = mockMvc.perform(post("/api/courses/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(200, res.getResponse().getStatus());
        User reloadedAdmin = userRepository.findById(admin.getId()).orElseThrow();
        assertEquals(Role.ADMIN, reloadedAdmin.getRole());
        assertEquals(adminOriginalName, reloadedAdmin.getName());
        assertEquals(adminOriginalCode, reloadedAdmin.getStudentCode());

        User createdStudent = userRepository.findByEmail("new.numeric.sv@student.iuh.edu.vn").orElseThrow();
        assertEquals(Role.STUDENT, createdStudent.getRole());
        assertEquals(String.valueOf(admin.getId()), createdStudent.getStudentCode());
        assertEquals(1, studentEnrollmentRepository.count());
        assertFalse(studentEnrollmentRepository.findAll().stream()
                .anyMatch(e -> e.getStudent().getId().equals(admin.getId())));
    }

    @Test
    @DisplayName("9. Học kỳ đã kết thúc kèm danh sách SV -> HTTP 400 kèm rowErrors")
    void bulkCreate_endedSemesterWithStudents_returnsRowError() throws Exception {
        Semester endedSem = semesterRepository.saveAndFlush(
                new Semester("HK-CU", baseDate.minusMonths(5), baseDate.minusDays(2))
        );
        Map<String, Object> c1 = classItem(
                "Lớp Kỳ Cũ", subject.getId(), lecturer.getId(), 2, 6, validLessons(2),
                List.of(studentDto("SV777", "Nguyễn Văn C", "sv777@student.iuh.edu.vn", "DHKTPM18A"))
        );

        Map<String, Object> payload = Map.of("semesterId", endedSem.getId(), "classes", List.of(c1));
        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(0, json.get("rowErrors").get(0).get("index").asInt());
        assertEquals(0, courseRepository.count());
    }

    @Test
    @DisplayName("6. Phân quyền: LECTURER và STUDENT gọi endpoint bulk bị từ chối HTTP 403")
    void bulkCreate_nonAdmin_forbidden() throws Exception {
        Map<String, Object> c1 = classItem("Lớp Test", subject.getId(), lecturer.getId(), 2, 6, validLessons(2), null);
        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1));
        String body = objectMapper.writeValueAsString(payload);

        MvcResult lecRes = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(lecturer))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn();
        assertEquals(403, lecRes.getResponse().getStatus());

        MvcResult stuRes = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(studentUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn();
        assertEquals(403, stuRes.getResponse().getStatus());
    }

    @Test
    @DisplayName("7. Danh sách rỗng hoặc vượt quá 200 lớp -> HTTP 400")
    void bulkCreate_emptyOrTooMany_badRequest() throws Exception {
        Map<String, Object> emptyPayload = Map.of("semesterId", semester.getId(), "classes", List.of());
        MvcResult emptyRes = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emptyPayload)))
                .andReturn();
        assertEquals(400, emptyRes.getResponse().getStatus());

        List<Map<String, Object>> overLimit = new ArrayList<>();
        List<Map<String, Object>> lessons = validLessons(1);
        for (int i = 0; i < 201; i++) {
            overLimit.add(classItem("Lop " + i, subject.getId(), lecturer.getId(), 1, 3, lessons, null));
        }
        Map<String, Object> overPayload = Map.of("semesterId", semester.getId(), "classes", overLimit);
        MvcResult overRes = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(overPayload)))
                .andReturn();
        assertEquals(400, overRes.getResponse().getStatus());
    }

    @Test
    @DisplayName("10. Chặn trùng lịch giảng viên trong cùng lô bulk (Tiết 1-3 vs Tiết 2-4) -> HTTP 400 + rollback")
    void bulkCreate_intraBatchLecturerOverlap_returnsRowErrorAndRollback() throws Exception {
        Map<String, Object> c1 = classItem("Lớp 1 Tiết 1-3", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 1), null);
        Map<String, Object> c2 = classItem("Lớp 2 Tiết 2-4", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 2), null);

        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1, c2));
        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(1, json.get("rowErrors").size());
        assertEquals(1, json.get("rowErrors").get(0).get("index").asInt());
        assertTrue(json.get("rowErrors").get(0).get("message").asText().contains("trùng lịch dạy"));
        assertEquals(0, courseRepository.count());
        assertEquals(0, courseLessonRepository.count());
    }

    @Test
    @DisplayName("11. Chặn trùng lịch giảng viên với lớp đã có trong DB (Tiết 4-6 vs Tiết 4-6) -> HTTP 400 + rollback")
    void bulkCreate_dbLecturerOverlap_returnsRowErrorAndRollback() throws Exception {
        Course existing = courseRepository.saveAndFlush(new Course(subject, "Lớp Có Sẵn", "CS205-EXIST", semester, lecturer, 2));
        existing.setTotalPeriods(6);
        courseRepository.saveAndFlush(existing);
        LocalDate conflictDate = baseDate.plusDays(1);
        courseLessonRepository.saveAndFlush(new CourseLesson(existing, 1, conflictDate, 3, 4));
        courseLessonRepository.saveAndFlush(new CourseLesson(existing, 2, baseDate.plusDays(8), 3, 4));

        Map<String, Object> c1 = classItem("Lớp Trùng DB", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 4), null);
        Map<String, Object> payload = Map.of("semesterId", semester.getId(), "classes", List.of(c1));

        MvcResult res = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andReturn();

        assertEquals(400, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(0, json.get("rowErrors").get(0).get("index").asInt());
        assertTrue(json.get("rowErrors").get(0).get("message").asText().contains("trùng lịch dạy"));
        assertEquals(1, courseRepository.count());
    }

    @Test
    @DisplayName("12. API kiểm tra trùng lịch giảng viên (/api/admin/schedules/check-lecturer-conflicts) phát hiện cả DB và BATCH")
    void checkLecturerScheduleConflicts_detectsDbAndBatch() throws Exception {
        Course existing = courseRepository.saveAndFlush(new Course(subject, "Lớp DB", "CS205-DB1", semester, lecturer, 1));
        LocalDate d1 = baseDate.plusDays(1);
        LocalDate d2 = baseDate.plusDays(3);
        courseLessonRepository.saveAndFlush(new CourseLesson(existing, 1, d1, 3, 4)); // Tiết 4-6

        Map<String, Object> req = Map.of("classes", List.of(
                Map.of(
                        "rowKey", "r1",
                        "className", "Lớp A",
                        "lecturerId", lecturer.getId(),
                        "lessons", List.of(
                                Map.of("lessonDate", d1.toString(), "startPeriod", 4, "numPeriods", 3), // trùng DB
                                Map.of("lessonDate", d2.toString(), "startPeriod", 1, "numPeriods", 3)  // trùng BATCH với r2
                        )
                ),
                Map.of(
                        "rowKey", "r2",
                        "className", "Lớp B",
                        "lecturerId", lecturer.getId(),
                        "lessons", List.of(
                                Map.of("lessonDate", d2.toString(), "startPeriod", 2, "numPeriods", 3) // Tiết 2-4 giao 1-3
                        )
                )
        ));

        MvcResult res = mockMvc.perform(post("/api/admin/schedules/check-lecturer-conflicts")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andReturn();

        assertEquals(200, res.getResponse().getStatus());
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertTrue(json.get("hasConflicts").asBoolean());
        assertTrue(json.get("conflicts").size() >= 3);
    }

    @Test
    @DisplayName("13. API kiểm tra trùng lịch sinh viên (/api/students/check-schedule-conflicts) phát hiện trùng với DB và chéo lớp")
    void checkStudentScheduleConflicts_detectsDbAndBatch() throws Exception {
        User lec2 = saveUser("GV 2", "gv2.check@test.com", Role.LECTURER, "GV02");
        Subject sub2 = subjectRepository.saveAndFlush(new Subject("CS206", "Kiến Trúc Phần Mềm", departmentRepository.findAll().get(0), 3));
        Course existing = courseRepository.saveAndFlush(new Course(subject, "Lớp Đã Học", "CS205-OLD", semester, lec2, 1));
        LocalDate d1 = baseDate.plusDays(2);
        courseLessonRepository.saveAndFlush(new CourseLesson(existing, 1, d1, 3, 1)); // Tiết 1-3
        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(existing, studentUser));

        Course targetCourse = courseRepository.saveAndFlush(new Course(sub2, "Lớp Mới", "CS206-NEW", semester, lecturer, 1));
        courseLessonRepository.saveAndFlush(new CourseLesson(targetCourse, 1, d1, 3, 2)); // Tiết 2-4 (giao 1-3)

        Map<String, Object> singleReq = Map.of(
                "courseId", targetCourse.getId(),
                "students", List.of(studentDto(studentUser.getStudentCode(), studentUser.getName(), studentUser.getEmail(), "DHKTPM18A"))
        );

        MvcResult singleRes = mockMvc.perform(post("/api/students/check-schedule-conflicts")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(singleReq)))
                .andReturn();

        assertEquals(200, singleRes.getResponse().getStatus());
        JsonNode singleJson = objectMapper.readTree(singleRes.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertTrue(singleJson.get("hasConflicts").asBoolean());
        assertEquals(1, singleJson.get("conflicts").size());
        assertTrue(singleJson.get("conflicts").get(0).get("message").asText()
                .contains("Sinh viên này bị trùng lịch học với môn " + subject.getName()));
    }

    @Test
    @DisplayName("14. Nhập SV vào lớp có trùng lịch: từ chối khi acceptScheduleConflicts=false và cho phép khi =true")
    void importStudentsToClass_enforcesAcceptScheduleConflictsFlag() throws Exception {
        User lec2 = saveUser("GV 2", "gv2.imp@test.com", Role.LECTURER, "GV03");
        Subject sub2 = subjectRepository.saveAndFlush(new Subject("CS207", "Lập Trình Web", departmentRepository.findAll().get(0), 3));
        Course existing = courseRepository.saveAndFlush(new Course(subject, "Lớp 1", "CS205-S1", semester, lec2, 1));
        LocalDate d1 = baseDate.plusDays(5);
        courseLessonRepository.saveAndFlush(new CourseLesson(existing, 1, d1, 3, 4));
        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(existing, studentUser));

        Course targetCourse = courseRepository.saveAndFlush(new Course(sub2, "Lớp 2", "CS207-S2", semester, lecturer, 1));
        courseLessonRepository.saveAndFlush(new CourseLesson(targetCourse, 1, d1, 3, 4));

        List<Map<String, Object>> studentsBody = List.of(
                studentDto(studentUser.getStudentCode(), studentUser.getName(), studentUser.getEmail(), "DHKTPM18A")
        );

        MvcResult rejected = mockMvc.perform(post("/api/class-groups/" + targetCourse.getId() + "/students")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentsBody)))
                .andReturn();
        assertEquals(400, rejected.getResponse().getStatus());
        assertFalse(studentEnrollmentRepository.existsByCourseIdAndStudentId(targetCourse.getId(), studentUser.getId()));

        MvcResult accepted = mockMvc.perform(post("/api/class-groups/" + targetCourse.getId() + "/students?acceptScheduleConflicts=true")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(studentsBody)))
                .andReturn();
        assertEquals(200, accepted.getResponse().getStatus());
        assertTrue(studentEnrollmentRepository.existsByCourseIdAndStudentId(targetCourse.getId(), studentUser.getId()));
    }

    @Test
    @DisplayName("15. Nhập hàng loạt lớp có SV trùng lịch giữa 2 lớp: từ chối khi acceptStudentScheduleConflicts=false và cho phép khi =true")
    void bulkCreate_studentConflictFlagControlsAcceptance() throws Exception {
        User lec2 = saveUser("GV 2", "gv2.bulkstu@test.com", Role.LECTURER, "GV04");
        Subject sub2 = subjectRepository.saveAndFlush(new Subject("CS208", "An Toàn Bảo Mật", departmentRepository.findAll().get(0), 3));
        Map<String, Object> sharedStudent = studentDto("SV555", "Lê Trùng Lịch", "sv555@student.iuh.edu.vn", "DHKTPM18A");

        Map<String, Object> c1 = classItem("Lớp 1", subject.getId(), lecturer.getId(), 2, 6, validLessons(2, 1), List.of(sharedStudent));
        Map<String, Object> c2 = classItem("Lớp 2", sub2.getId(), lec2.getId(), 2, 6, validLessons(2, 2), List.of(sharedStudent));

        Map<String, Object> rejectedPayload = new LinkedHashMap<>();
        rejectedPayload.put("semesterId", semester.getId());
        rejectedPayload.put("acceptStudentScheduleConflicts", false);
        rejectedPayload.put("classes", List.of(c1, c2));

        MvcResult rejected = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(rejectedPayload)))
                .andReturn();
        assertEquals(400, rejected.getResponse().getStatus());
        JsonNode rejJson = objectMapper.readTree(rejected.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertTrue(rejJson.get("rowErrors").size() >= 1);
        assertEquals(0, courseRepository.count());

        Map<String, Object> acceptedPayload = new LinkedHashMap<>();
        acceptedPayload.put("semesterId", semester.getId());
        acceptedPayload.put("acceptStudentScheduleConflicts", true);
        acceptedPayload.put("classes", List.of(c1, c2));

        MvcResult accepted = mockMvc.perform(post("/api/admin/class-groups/bulk")
                        .header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(acceptedPayload)))
                .andReturn();
        assertEquals(200, accepted.getResponse().getStatus());
        assertEquals(2, courseRepository.count());
        assertEquals(2, studentEnrollmentRepository.count());
    }
}
