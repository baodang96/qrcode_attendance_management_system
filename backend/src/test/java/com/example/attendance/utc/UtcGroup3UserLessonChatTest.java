package com.example.attendance.utc;

import com.example.attendance.dto.CourseLessonDto;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.*;
import com.example.attendance.service.CourseLessonService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.junit.jupiter.api.*;
import org.springframework.http.MediaType;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * Bộ kiểm thử tự động JUnit 5 (UTC) cho Nhóm 3:
 * - Chức năng 7: Quản lý người dùng (Thêm, sửa, xoá mềm)
 * - Chức năng 8: Quản lý buổi học (Thêm lịch, sửa lịch, xoá lịch & đóng phiên buổi học)
 * - Chức năng 9: Chat giữa giảng viên và sinh viên (Khởi tạo hội thoại, gửi/nhận/đánh dấu đã đọc & WebSocket)
 */
@TestMethodOrder(MethodOrderer.DisplayName.class)
public class UtcGroup3UserLessonChatTest extends UtcBaseIntegrationTest {

    private static final List<UtcCaseRecord> RECORDS = Collections.synchronizedList(new ArrayList<>());

    private static final ZoneId VN_ZONE = CourseLessonService.VN_ZONE;
    private static final Instant FIXED_BASE_INSTANT =
            ZonedDateTime.of(LocalDate.of(2026, 9, 1), LocalTime.of(8, 0), VN_ZONE).toInstant();

    @PersistenceContext
    private EntityManager entityManager;

    private User adminUser;
    private User lecturer1;
    private User lecturer2;
    private User student1;
    private User student2;
    private User studentUnenrolled;

    private Department deptCntt;
    private Subject subjectWeb;
    private Semester activeSemester;
    private Semester endedSemester;
    private ClassGroup nominalClassA;
    private ClassGroup nominalClassB;
    private Course activeCourse;
    private Course endedCourse;

    @BeforeEach
    void setUpGroup3() {
        courseLessonService.setClock(Clock.fixed(FIXED_BASE_INSTANT, VN_ZONE));

        deptCntt = seedDepartment("CNTT_G3", "Khoa Công nghệ Thông tin G3");
        subjectWeb = seedSubject("IT301_G3", "Phát triển Ứng dụng Web G3", deptCntt, 3);

        LocalDate todayReal = LocalDate.now(VN_ZONE);
        LocalDate activeEnd = todayReal.isAfter(LocalDate.of(2026, 12, 31))
                ? todayReal.plusMonths(6)
                : LocalDate.of(2027, 6, 30);
        activeSemester = seedSemester("HK1-2026-2027-G3", LocalDate.of(2026, 1, 1), activeEnd);
        endedSemester = seedSemester("HK2-2023-2024-G3", LocalDate.of(2024, 1, 1), LocalDate.of(2024, 6, 30));

        nominalClassA = seedNominalClass("DHKTPM17A_G3", deptCntt);
        nominalClassB = seedNominalClass("DHKTPM17B_G3", deptCntt);

        adminUser = seedUser("Quản Trị Hệ Thống G3", "admin.g3@iuh.edu.vn", "Admin@123", Role.ADMIN, "0901000001", "ADM_G3_01", true);
        lecturer1 = seedUser("TS. Nguyễn Minh Giảng", "lec1.g3@iuh.edu.vn", "Lec@123", Role.LECTURER, "0901000002", "GV2026001", true);
        lecturer2 = seedUser("ThS. Lê Hoàng Khoa", "lec2.g3@iuh.edu.vn", "Lec@123", Role.LECTURER, "0901000003", "GV2026002", true);

        student1 = seedUser("Trần Văn Sinh Một", "sv1.g3@student.iuh.edu.vn", "Sv@123", Role.STUDENT, "0902000001", "SV2026001", true);
        student1.setClassGroup(nominalClassA);
        student1 = userRepository.saveAndFlush(student1);

        student2 = seedUser("Phạm Thị Sinh Hai", "sv2.g3@student.iuh.edu.vn", "Sv@123", Role.STUDENT, "0902000002", "SV2026002", true);
        student2.setClassGroup(nominalClassA);
        student2 = userRepository.saveAndFlush(student2);

        studentUnenrolled = seedUser("Hoàng Văn Ngoài Lớp", "sv.out.g3@student.iuh.edu.vn", "Sv@123", Role.STUDENT, "0902000003", "SV2026003", true);

        Course cActive = new Course(subjectWeb, "DHKTPM17A - Nhóm 1 G3", "IT301-G3-01", activeSemester, lecturer1, 3);
        cActive.setTotalPeriods(9);
        activeCourse = courseRepository.saveAndFlush(cActive);

        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(activeCourse, student1));
        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(activeCourse, student2));

        Course cEnded = new Course(subjectWeb, "DHKTPM17A - Lớp Đã Kết Thúc G3", "IT301-G3-OLD", endedSemester, lecturer1, 3);
        cEnded.setTotalPeriods(9);
        endedCourse = courseRepository.saveAndFlush(cEnded);

        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(endedCourse, student1));
    }

    @AfterEach
    void tearDownGroup3() {
        courseLessonService.setClock(null);
    }

    @AfterAll
    static void exportJson() {
        writeRecordsToFile("group3.json", RECORDS);
    }

    // =========================================================================
    // HELPER METHODS
    // =========================================================================

    private static CourseLessonDto lessonDto(LocalDate date, int startPeriod, int numPeriods) {
        CourseLessonDto dto = new CourseLessonDto();
        dto.setLessonDate(date);
        dto.setStartPeriod(startPeriod);
        dto.setNumPeriods(numPeriods);
        return dto;
    }

    private Course createCustomCourse(String nameSuffix, int totalSessions, int totalPeriods) {
        Course c = new Course(
                subjectWeb,
                "LHP Kiểm Thử " + nameSuffix,
                "IT301-" + nameSuffix,
                activeSemester,
                lecturer1,
                totalSessions
        );
        c.setTotalPeriods(totalPeriods);
        return courseRepository.saveAndFlush(c);
    }

    private List<CourseLesson> seedStandardThreeLessons(Course course) {
        List<CourseLesson> created = courseLessonService.createLessonsForCourse(course, List.of(
                lessonDto(LocalDate.of(2026, 9, 10), 1, 3),
                lessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                lessonDto(LocalDate.of(2026, 9, 20), 1, 3)
        ));
        courseLessonRepository.flush();
        return created;
    }

    private UtcCaseRecord newUserCreateRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "7. Quản lý người dùng (Thêm, xoá, sửa)";
        rec.functionCode = "UserController.createUser / UserService.createUser";
        rec.functionName = "Quản lý người dùng - Thêm người dùng";
        rec.linesOfCode = 66;
        rec.testRequirement = "Kiểm tra Admin thêm mới tài khoản người dùng (Sinh viên/Giảng viên/Admin), mật khẩu mặc định, kiểm tra trùng email, trùng mã số và phân quyền.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newUserUpdateRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "7. Quản lý người dùng (Thêm, xoá, sửa)";
        rec.functionCode = "UserController.updateUser / UserService.updateUser";
        rec.functionName = "Quản lý người dùng - Sửa người dùng";
        rec.linesOfCode = 70;
        rec.testRequirement = "Kiểm tra Admin chỉnh sửa hồ sơ, vai trò, lớp danh nghĩa và trạng thái hoạt động của người dùng theo ID.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newUserDeleteRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "7. Quản lý người dùng (Thêm, xoá, sửa)";
        rec.functionCode = "UserController.deleteUser / UserService.softDeleteUser";
        rec.functionName = "Quản lý người dùng - Xoá mềm người dùng";
        rec.linesOfCode = 13;
        rec.testRequirement = "Kiểm tra Admin xoá mềm (vô hiệu hoá status=false) tài khoản người dùng theo ID hoặc mã số sinh viên.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newLessonCreateRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "8. Quản lý buổi học (Thêm, xoá, sửa)";
        rec.functionCode = "CourseLessonService.createLessonsForCourse";
        rec.functionName = "Quản lý buổi học - Thêm danh sách buổi học";
        rec.linesOfCode = 78;
        rec.testRequirement = "Kiểm tra khởi tạo danh sách buổi học cho lớp học phần, kiểm tra khớp tổng số buổi/tiết, giới hạn tiết 1-16 trong 1 ca duy nhất, không trùng giờ và tự động sắp xếp.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newLessonUpdateRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "8. Quản lý buổi học (Thêm, xoá, sửa)";
        rec.functionCode = "CourseLessonController.updateLessonSchedule / CourseLessonService.updateLessonSchedule";
        rec.functionName = "Quản lý buổi học - Sửa lịch buổi học";
        rec.linesOfCode = 132;
        rec.testRequirement = "Kiểm tra Admin dời ngày học và tiết bắt đầu của buổi học chưa diễn ra, khóa buổi đã học/đã tạo QR, kiểm tra trùng giờ và tự động đánh lại thứ tự buổi.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newLessonDeleteAndCloseRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "8. Quản lý buổi học (Thêm, xoá, sửa)";
        rec.functionCode = "CourseLessonRepository.deleteByCourseId & SessionController.closeSession";
        rec.functionName = "Quản lý buổi học - Xoá lịch buổi học & Đóng phiên buổi học";
        rec.linesOfCode = 55;
        rec.testRequirement = "Kiểm tra xoá lịch buổi học của lớp học phần, ràng buộc toàn vẹn khi buổi học đã có phiên điểm danh, API xoá lẻ buổi học và đóng sớm phiên điểm danh.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newChatConversationRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "9. Chat giữa giảng viên và sinh viên";
        rec.functionCode = "MessageController.getOrCreateConversation / MessageService.getOrCreateConversation";
        rec.functionName = "Chat - Khởi tạo / Mở cuộc hội thoại";
        rec.linesOfCode = 86;
        rec.testRequirement = "Kiểm tra khởi tạo hoặc lấy cuộc hội thoại giữa Sinh viên đã ghi danh và Giảng viên phụ trách lớp học phần còn hiệu lực học kỳ.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newChatMessageRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "9. Chat giữa giảng viên và sinh viên";
        rec.functionCode = "MessageController.sendMessage / MessageService.sendMessage & ChatWebSocketController";
        rec.functionName = "Chat - Gửi, nhận và đánh dấu đã đọc tin nhắn";
        rec.linesOfCode = 102;
        rec.testRequirement = "Kiểm tra gửi tin nhắn qua REST và WebSocket STOMP, tự động cắt khoảng trắng, phát tán thời gian thực, kiểm tra tư cách thành viên và khóa gửi khi hết học kỳ.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    // =========================================================================
    // 7.1 THÊM NGƯỜI DÙNG (UTCID01 .. UTCID08)
    // =========================================================================

    @Test
    @DisplayName("7.1-UTCID01: Admin tạo Sinh viên đầy đủ thông tin hợp lệ")
    void test7_1_utcid01_createStudentValid() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID01", "N");
        rec.precondition = "Tài khoản ADMIN đã xác thực JWT; lớp danh nghĩa DHKTPM17A_G3 đã tồn tại; email và mã SV chưa đăng ký.";
        rec.inputs.put("studentCode", "\"21009001\"");
        rec.inputs.put("name", "\"Nguyễn Văn Sinh Mới\"");
        rec.inputs.put("email", "\"sv.new01@student.iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"MatKhau@123\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Tạo tài khoản STUDENT thành công với status=true";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv.new01@student.iuh.edu.vn, status=true)";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Nguyễn Văn Sinh Mới");
        body.put("email", "sv.new01@student.iuh.edu.vn");
        body.put("password", "MatKhau@123");
        body.put("role", "STUDENT");
        body.put("gender", "Nam");
        body.put("phone", "0909111222");
        body.put("dob", "2004-05-20");
        body.put("classGroupId", nominalClassA.getId().toString());
        body.put("studentCode", "21009001");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("status").asBoolean()
                        && "STUDENT".equals(c.jsonBody.path("role").asText())
                        && "21009001".equals(c.jsonBody.path("studentCode").asText()),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID02: Admin tạo Giảng viên để trống mật khẩu nhận mặc định 1111")
    void test7_1_utcid02_createLecturerDefaultPassword() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID02", "N");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; email gv.new02@iuh.edu.vn chưa tồn tại trong CSDL.";
        rec.inputs.put("studentCode", "\"GV2026099\"");
        rec.inputs.put("name", "\"TS. Trần Thị Giảng\"");
        rec.inputs.put("email", "\"gv.new02@iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"LECTURER\", password=\"\" (mặc định \"1111\")");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Tạo tài khoản LECTURER với mật khẩu mặc định \"1111\" đã băm BCrypt";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=gv.new02@iuh.edu.vn, status=true)";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "TS. Trần Thị Giảng");
        body.put("email", "gv.new02@iuh.edu.vn");
        body.put("password", "");
        body.put("role", "LECTURER");
        body.put("gender", "Nữ");
        body.put("phone", "0909333444");
        body.put("dob", "1986-10-12");
        body.put("studentCode", "GV2026099");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        User saved = userRepository.findByEmail("gv.new02@iuh.edu.vn").orElse(null);
        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "LECTURER".equals(c.jsonBody.path("role").asText())
                        && saved != null
                        && passwordEncoder.matches("1111", saved.getPasswordHash()),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID03: Tạo người dùng với họ tên biên 2 ký tự và role chữ thường")
    void test7_1_utcid03_createBoundaryNameAndLowercaseRole() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID03", "B");
        rec.precondition = "Tài khoản ADMIN đã xác thực; email an.lec03@iuh.edu.vn chưa tồn tại.";
        rec.inputs.put("studentCode", "\"GV2026103\"");
        rec.inputs.put("name", "\"An\" (2 ký tự)");
        rec.inputs.put("email", "\"an.lec03@iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"lecturer\" (chữ thường), password=\"123456\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Chuẩn hóa role=\"LECTURER\" và lưu tên \"An\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=an.lec03@iuh.edu.vn, status=true)";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "An");
        body.put("email", "an.lec03@iuh.edu.vn");
        body.put("password", "123456");
        body.put("role", "lecturer");
        body.put("studentCode", "GV2026103");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "LECTURER".equals(c.jsonBody.path("role").asText())
                        && "An".equals(c.jsonBody.path("name").asText()),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID04: Tạo người dùng trùng email đã đăng ký")
    void test7_1_utcid04_duplicateEmail() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID04", "A");
        rec.precondition = "Email sv1.g3@student.iuh.edu.vn đã được đăng ký cho sinh viên khác trong hệ thống.";
        rec.inputs.put("studentCode", "\"21009004\"");
        rec.inputs.put("name", "\"Sinh Viên Trùng Email\"");
        rec.inputs.put("email", "\"" + student1.getEmail() + "\" (trùng)");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"123456\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Email already registered: " + student1.getEmail();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Sinh Viên Trùng Email");
        body.put("email", student1.getEmail());
        body.put("password", "123456");
        body.put("role", "STUDENT");
        body.put("studentCode", "21009004");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Email already registered"),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID05: Tạo người dùng trùng mã số sinh viên đã tồn tại")
    void test7_1_utcid05_duplicateStudentCode() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID05", "A");
        rec.precondition = "Mã sinh viên SV2026001 đã tồn tại trên tài khoản student1.";
        rec.inputs.put("studentCode", "\"" + student1.getStudentCode() + "\" (trùng)");
        rec.inputs.put("name", "\"Sinh Viên Trùng Mã Số\"");
        rec.inputs.put("email", "\"sv.dupcode@student.iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"123456\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Mã sinh viên / giảng viên đã tồn tại: " + student1.getStudentCode();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Sinh Viên Trùng Mã Số");
        body.put("email", "sv.dupcode@student.iuh.edu.vn");
        body.put("password", "123456");
        body.put("role", "STUDENT");
        body.put("studentCode", student1.getStudentCode());

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Mã sinh viên / giảng viên đã tồn tại"),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID06: Tạo người dùng với ngày sinh sai định dạng")
    void test7_1_utcid06_invalidDobFormat() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID06", "A");
        rec.precondition = "Tài khoản ADMIN đã xác thực; gửi chuỗi ngày sinh sai chuẩn ISO YYYY-MM-DD.";
        rec.inputs.put("studentCode", "\"21009006\"");
        rec.inputs.put("name", "\"Sinh Viên Sai Ngày Sinh\"");
        rec.inputs.put("email", "\"sv.baddob@student.iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"123456\", dob=\"2004/13/45\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "DateTimeParseException";
        rec.expectedLogMessage = "Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD).";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Sinh Viên Sai Ngày Sinh");
        body.put("email", "sv.baddob@student.iuh.edu.vn");
        body.put("password", "123456");
        body.put("role", "STUDENT");
        body.put("dob", "2004/13/45");
        body.put("studentCode", "21009006");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400 && "DateTimeParseException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("7.1-UTCID07: Tài khoản LECTURER gọi API tạo người dùng bị chặn 403")
    void test7_1_utcid07_lecturerForbidden() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID07", "A");
        rec.precondition = "Người dùng đăng nhập mang vai trò LECTURER (không có quyền ROLE_ADMIN).";
        rec.inputs.put("studentCode", "\"21009007\"");
        rec.inputs.put("name", "\"Sinh Viên Tạo Trái Quyền\"");
        rec.inputs.put("email", "\"sv.unauth@student.iuh.edu.vn\"");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"123456\"");
        rec.inputs.put("callerRole", "\"LECTURER\"");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "HttpStatus403";
        rec.expectedLogMessage = "Từ chối truy cập do không có quyền ADMIN";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Sinh Viên Tạo Trái Quyền");
        body.put("email", "sv.unauth@student.iuh.edu.vn");
        body.put("password", "123456");
        body.put("role", "STUDENT");
        body.put("studentCode", "21009007");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(lecturer1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    @Test
    @DisplayName("7.1-UTCID08: Admin gửi tên rỗng và email sai định dạng (kiểm tra ràng buộc validate)")
    void test7_1_utcid08_blankNameAndInvalidEmailFormat() throws Exception {
        UtcCaseRecord rec = newUserCreateRecord("UTCID08", "A");
        rec.precondition = "Tài khoản ADMIN đã xác thực; gửi dữ liệu name rỗng và email không đúng định dạng chuẩn.";
        rec.inputs.put("studentCode", "\"21009008\"");
        rec.inputs.put("name", "\"\" (rỗng)");
        rec.inputs.put("email", "\"sai-dinh-dang-email\"");
        rec.inputs.put("role & password", "role=\"STUDENT\", password=\"123456\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException / MethodArgumentNotValidException";
        rec.expectedLogMessage = "Báo lỗi xác thực: họ tên không được để trống và email phải đúng định dạng";
        rec.note = "Phát hiện lỗi thiếu kiểm tra hợp lệ (@Valid/validate) cho trường name rỗng và định dạng email khi tạo người dùng.";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "");
        body.put("email", "sai-dinh-dang-email");
        body.put("password", "123456");
        body.put("role", "STUDENT");
        body.put("studentCode", "21009008");

        CapturedExecution cap = executeMvc(post("/api/admin/users")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-USER-01");
    }

    // =========================================================================
    // 7.2 SỬA NGƯỜI DÙNG (UTCID01 .. UTCID06)
    // =========================================================================

    @Test
    @DisplayName("7.2-UTCID01: Admin cập nhật hợp lệ hồ sơ và lớp danh nghĩa của người dùng")
    void test7_2_utcid01_updateUserValid() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID01", "N");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; tài khoản student1 và lớp danh nghĩa DHKTPM17B_G3 đang tồn tại.";
        rec.inputs.put("targetUserId", "\"" + student1.getId() + "\"");
        rec.inputs.put("name & email", "name=\"Trần Văn Sinh Đã Sửa\", email=\"sv1.updated@student.iuh.edu.vn\"");
        rec.inputs.put("role & status", "role=\"STUDENT\", status=true, gender=\"Nữ\", phone=\"0988776655\"");
        rec.inputs.put("studentCode & classGroupId", "studentCode=\"SV2026001_M\", classGroupId=\"" + nominalClassB.getId() + "\"");
        rec.expectedReturn = "Success (HTTP 200) - Cập nhật thành công tên, email, SĐT, giới tính và lớp danh nghĩa";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv1.updated@student.iuh.edu.vn, status=true)";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Trần Văn Sinh Đã Sửa");
        body.put("email", "sv1.updated@student.iuh.edu.vn");
        body.put("role", "STUDENT");
        body.put("gender", "Nữ");
        body.put("phone", "0988776655");
        body.put("dob", "2004-08-22");
        body.put("status", true);
        body.put("classGroupId", nominalClassB.getId().toString());
        body.put("studentCode", "SV2026001_M");

        CapturedExecution cap = executeMvc(put("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "Trần Văn Sinh Đã Sửa".equals(c.jsonBody.path("name").asText())
                        && "sv1.updated@student.iuh.edu.vn".equals(c.jsonBody.path("email").asText())
                        && nominalClassB.getId().equals(c.jsonBody.path("classGroupId").asLong()),
                null);
    }

    @Test
    @DisplayName("7.2-UTCID02: Admin gỡ lớp danh nghĩa (classGroupId rỗng) và khóa tài khoản (status=false)")
    void test7_2_utcid02_clearClassGroupAndDisableStatus() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID02", "B");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; student1 hiện đang gắn với lớp danh nghĩa DHKTPM17A_G3 và status=true.";
        rec.inputs.put("targetUserId", "\"" + student1.getId() + "\"");
        rec.inputs.put("name & email", "Giữ nguyên (không truyền)");
        rec.inputs.put("role & status", "status=false");
        rec.inputs.put("studentCode & classGroupId", "classGroupId=\"\" (chuỗi rỗng để gỡ lớp)");
        rec.expectedReturn = "Success (HTTP 200) - status=false và classGroupId=null";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=" + student1.getEmail() + ", status=false)";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("classGroupId", "");
        body.put("status", false);

        CapturedExecution cap = executeMvc(put("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && !c.jsonBody.path("status").asBoolean()
                        && c.jsonBody.path("classGroupId").isNull(),
                null);
    }

    @Test
    @DisplayName("7.2-UTCID03: Cập nhật người dùng với ID không tồn tại")
    void test7_2_utcid03_userIdNotFound() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID03", "A");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; không tồn tại người dùng có id=999999.";
        rec.inputs.put("targetUserId", "\"999999\" (không tồn tại)");
        rec.inputs.put("name & email", "name=\"Người Dùng Ảo\"");
        rec.inputs.put("role & status", "status=true");
        rec.inputs.put("studentCode & classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "User not found: 999999";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Người Dùng Ảo");
        body.put("status", true);

        CapturedExecution cap = executeMvc(put("/api/admin/users/999999")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 404 && "ResourceNotFoundException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("7.2-UTCID04: Cập nhật email trùng với người dùng khác")
    void test7_2_utcid04_duplicateEmailOnUpdate() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID04", "A");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; student1 và student2 đều đã tồn tại với 2 email riêng biệt.";
        rec.inputs.put("targetUserId", "\"" + student1.getId() + "\"");
        rec.inputs.put("name & email", "email=\"" + student2.getEmail() + "\" (thuộc về student2)");
        rec.inputs.put("role & status", "status=true");
        rec.inputs.put("studentCode & classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Email already in use: " + student2.getEmail();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("email", student2.getEmail());

        CapturedExecution cap = executeMvc(put("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Email already in use"),
                null);
    }

    @Test
    @DisplayName("7.2-UTCID05: Cập nhật studentCode trùng với mã số của sinh viên khác")
    void test7_2_utcid05_duplicateStudentCodeOnUpdate() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID05", "A");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; student2 đang sở hữu mã số sinh viên " + student2.getStudentCode() + ".";
        rec.inputs.put("targetUserId", "\"" + student1.getId() + "\"");
        rec.inputs.put("name & email", "Giữ nguyên");
        rec.inputs.put("role & status", "callerRole=\"ADMIN\"");
        rec.inputs.put("studentCode & classGroupId", "studentCode=\"" + student2.getStudentCode() + "\" (trùng student2)");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Từ chối cập nhật do mã số sinh viên đã thuộc về tài khoản khác";
        rec.note = "Phát hiện lỗi UserService.updateUser gán thẳng studentCode mới mà không kiểm tra trùng lặp với người dùng khác.";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("studentCode", student2.getStudentCode());

        CapturedExecution cap = executeMvc(put("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-USER-02");
    }

    @Test
    @DisplayName("7.2-UTCID06: Tài khoản STUDENT gọi API sửa người dùng bị chặn 403")
    void test7_2_utcid06_studentForbidden() throws Exception {
        UtcCaseRecord rec = newUserUpdateRecord("UTCID06", "A");
        rec.precondition = "Tài khoản đang đăng nhập mang vai trò STUDENT (không có quyền ADMIN).";
        rec.inputs.put("targetUserId", "\"" + student2.getId() + "\"");
        rec.inputs.put("name & email", "name=\"Sửa Trái Phép\"");
        rec.inputs.put("role & status", "callerRole=\"STUDENT\"");
        rec.inputs.put("studentCode & classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "HttpStatus403";
        rec.expectedLogMessage = "Từ chối truy cập do không đủ quyền quản trị";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Sửa Trái Phép");

        CapturedExecution cap = executeMvc(put("/api/admin/users/" + student2.getId())
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    // =========================================================================
    // 7.3 XOÁ (VÔ HIỆU HOÁ) NGƯỜI DÙNG (UTCID01 .. UTCID05)
    // =========================================================================

    @Test
    @DisplayName("7.3-UTCID01: Admin xoá mềm người dùng theo ID hợp lệ")
    void test7_3_utcid01_softDeleteById() {
        UtcCaseRecord rec = newUserDeleteRecord("UTCID01", "N");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; tài khoản student1 đang hoạt động (status=true).";
        rec.inputs.put("targetId", "\"" + student1.getId() + "\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Tài khoản chuyển sang status=false";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=" + student1.getEmail() + ", status=false)";

        CapturedExecution cap = executeMvc(delete("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(adminUser)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && !c.jsonBody.path("status").asBoolean(),
                null);
    }

    @Test
    @DisplayName("7.3-UTCID02: Admin xoá mềm người dùng theo mã số sinh viên (studentCode)")
    void test7_3_utcid02_softDeleteByStudentCode() {
        UtcCaseRecord rec = newUserDeleteRecord("UTCID02", "B");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; student2 có mã sinh viên SV2026002 và đang có status=true.";
        rec.inputs.put("targetId", "\"" + student2.getStudentCode() + "\" (tra cứu theo mã SV)");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Tìm đúng sinh viên theo mã số và chuyển status=false";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=" + student2.getEmail() + ", status=false)";

        CapturedExecution cap = executeMvc(delete("/api/admin/users/" + student2.getStudentCode())
                .header("Authorization", bearer(adminUser)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && !c.jsonBody.path("status").asBoolean(),
                null);
    }

    @Test
    @DisplayName("7.3-UTCID03: Xoá mềm người dùng với ID không tồn tại")
    void test7_3_utcid03_softDeleteNotFound() {
        UtcCaseRecord rec = newUserDeleteRecord("UTCID03", "A");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; không có người dùng nào mang ID hoặc mã 999999.";
        rec.inputs.put("targetId", "\"999999\"");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "User not found: 999999";

        CapturedExecution cap = executeMvc(delete("/api/admin/users/999999")
                .header("Authorization", bearer(adminUser)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 404 && "ResourceNotFoundException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("7.3-UTCID04: Tài khoản LECTURER gọi API xoá người dùng bị chặn 403")
    void test7_3_utcid04_lecturerDeleteForbidden() {
        UtcCaseRecord rec = newUserDeleteRecord("UTCID04", "A");
        rec.precondition = "Người gọi đăng nhập bằng tài khoản LECTURER; mục tiêu là student1.";
        rec.inputs.put("targetId", "\"" + student1.getId() + "\"");
        rec.inputs.put("callerRole", "\"LECTURER\"");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "HttpStatus403";
        rec.expectedLogMessage = "Từ chối truy cập do chỉ ADMIN được phép vô hiệu hoá người dùng";

        CapturedExecution cap = executeMvc(delete("/api/admin/users/" + student1.getId())
                .header("Authorization", bearer(lecturer1)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    @Test
    @DisplayName("7.3-UTCID05: Admin tự xoá mềm chính tài khoản đang đăng nhập")
    void test7_3_utcid05_adminSelfDelete() {
        UtcCaseRecord rec = newUserDeleteRecord("UTCID05", "A");
        rec.precondition = "Tài khoản ADMIN đang đăng nhập gọi API xoá mềm với ID của chính mình.";
        rec.inputs.put("targetId", "\"" + adminUser.getId() + "\" (chính adminId đang đăng nhập)");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400) - Không cho phép tự vô hiệu hoá chính tài khoản quản trị đang đăng nhập";
        rec.expectedException = "IllegalArgumentException / IllegalStateException";
        rec.expectedLogMessage = "Quản trị viên không thể tự khóa tài khoản của chính mình";
        rec.note = "Phát hiện lỗi hệ thống chưa chặn Admin tự xóa mềm (khóa) chính tài khoản đang đăng nhập.";

        CapturedExecution cap = executeMvc(delete("/api/admin/users/" + adminUser.getId())
                .header("Authorization", bearer(adminUser)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-USER-03");
    }

    // =========================================================================
    // 8.1 THÊM LỊCH BUỔI HỌC (UTCID01 .. UTCID09)
    // =========================================================================

    @Test
    @DisplayName("8.1-UTCID01: Tạo 3 buổi học hợp lệ ngày lộn xộn và tự động sắp xếp thứ tự")
    void test8_1_utcid01_createLessonsOutOfOrderAutoSorted() {
        Course course = createCustomCourse("L81-01", 3, 9);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID01", "N");
        rec.precondition = "Lớp học phần cấu hình totalSessions=3, totalPeriods=9 chưa có lịch buổi học.";
        rec.inputs.put("courseConfig", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessonList", "[2026-09-20, 2026-09-10, 2026-09-15] (ngày lộn xộn)");
        rec.inputs.put("shiftAndPeriods", "Mỗi buổi Tiết 1-3 (3 tiết, Ca Sáng)");
        rec.expectedReturn = "Success - Lưu 3 buổi, tự sắp xếp [10/09, 15/09, 20/09] với lessonOrder [1, 2, 3]";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo thành công 3 buổi học đã sắp xếp theo thứ tự thời gian";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 20), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 15), 1, 3)
                )),
                list -> String.format("Created %d lessons: B%d=%s, B%d=%s, B%d=%s",
                        list.size(),
                        list.get(0).getLessonOrder(), list.get(0).getLessonDate(),
                        list.get(1).getLessonOrder(), list.get(1).getLessonDate(),
                        list.get(2).getLessonOrder(), list.get(2).getLessonDate())
        );

        List<CourseLesson> saved = courseLessonRepository.findByCourseIdOrderByLessonOrderAsc(course.getId());
        recordAndVerify(RECORDS, rec, cap,
                c -> "Success".equals(c.actualReturn)
                        && saved.size() == 3
                        && LocalDate.of(2026, 9, 10).equals(saved.get(0).getLessonDate()) && saved.get(0).getLessonOrder() == 1
                        && LocalDate.of(2026, 9, 15).equals(saved.get(1).getLessonDate()) && saved.get(1).getLessonOrder() == 2
                        && LocalDate.of(2026, 9, 20).equals(saved.get(2).getLessonDate()) && saved.get(2).getLessonOrder() == 3,
                null);
    }

    @Test
    @DisplayName("8.1-UTCID02: Biên tối đa từng ca học Sáng (1-6), Chiều (7-12), Tối (13-16)")
    void test8_1_utcid02_maxPeriodsPerShiftBoundary() {
        Course course = createCustomCourse("L81-02", 3, 16);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID02", "B");
        rec.precondition = "Lớp học phần cấu hình totalSessions=3, totalPeriods=16.";
        rec.inputs.put("courseConfig", "totalSessions=3, totalPeriods=16");
        rec.inputs.put("lessonList", "3 buổi học ngày 10/09/2026 ở 3 ca Sáng, Chiều, Tối");
        rec.inputs.put("shiftAndPeriods", "B1: Tiết 1-6 (6 tiết), B2: Tiết 7-12 (6 tiết), B3: Tiết 13-16 (4 tiết)");
        rec.expectedReturn = "Success - Khởi tạo thành công 3 buổi chạm biên tối đa của cả 3 ca học";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo thành công 3 buổi học tổng cộng 16 tiết";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 6),
                        lessonDto(LocalDate.of(2026, 9, 10), 7, 6),
                        lessonDto(LocalDate.of(2026, 9, 10), 13, 4)
                )),
                list -> "Created " + list.size() + " full-shift lessons (endPeriods="
                        + list.get(0).getEndPeriod() + "," + list.get(1).getEndPeriod() + "," + list.get(2).getEndPeriod() + ")"
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Success".equals(c.actualReturn) && c.actualLogMessage.contains("endPeriods=6,12,16"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID03: Biên tối thiểu 1 tiết tại Tiết 1 và Tiết 16")
    void test8_1_utcid03_minOnePeriodAtEdges() {
        Course course = createCustomCourse("L81-03", 2, 2);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID03", "B");
        rec.precondition = "Lớp học phần cấu hình totalSessions=2, totalPeriods=2.";
        rec.inputs.put("courseConfig", "totalSessions=2, totalPeriods=2");
        rec.inputs.put("lessonList", "[2026-09-10, 2026-09-11]");
        rec.inputs.put("shiftAndPeriods", "Buổi 1: Tiết 1 (1 tiết), Buổi 2: Tiết 16 (1 tiết)");
        rec.expectedReturn = "Success - Khởi tạo hợp lệ tại hai đầu biên Tiết 1 và Tiết 16";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo thành công 2 buổi học biên tối thiểu 1 tiết";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 1),
                        lessonDto(LocalDate.of(2026, 9, 11), 16, 1)
                )),
                list -> "Created " + list.size() + " edge lessons (P" + list.get(0).getStartPeriod() + ", P" + list.get(1).getStartPeriod() + ")"
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Success".equals(c.actualReturn) && c.actualLogMessage.contains("P1, P16"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID04: Danh sách buổi học rỗng")
    void test8_1_utcid04_emptyLessonList() {
        Course course = createCustomCourse("L81-04", 3, 9);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID04", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=3, totalPeriods=9.";
        rec.inputs.put("courseConfig", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessonList", "List.of() (danh sách rỗng)");
        rec.inputs.put("shiftAndPeriods", "Không có");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Danh sách lịch các buổi học không được để trống!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of()),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("không được để trống"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID05: Số dòng lịch không khớp totalSessions của lớp")
    void test8_1_utcid05_mismatchTotalSessions() {
        Course course = createCustomCourse("L81-05", 3, 9);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID05", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=3, totalPeriods=9.";
        rec.inputs.put("courseConfig", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessonList", "2 buổi học (khác totalSessions=3)");
        rec.inputs.put("shiftAndPeriods", "Mỗi buổi Tiết 1-3 (tổng 6 tiết)");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 15), 1, 3)
                )),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("không khớp với Tổng số buổi học"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID06: Tổng số tiết lịch không khớp totalPeriods của lớp")
    void test8_1_utcid06_mismatchTotalPeriods() {
        Course course = createCustomCourse("L81-06", 3, 9);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID06", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=3, totalPeriods=9.";
        rec.inputs.put("courseConfig", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessonList", "3 buổi học [10/09, 15/09, 20/09]");
        rec.inputs.put("shiftAndPeriods", "3 tiết + 3 tiết + 2 tiết = 8 tiết (khác totalPeriods=9)");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Tổng số tiết học trong lịch (8 tiết) không khớp với Tổng số tiết học của lớp (9 tiết)!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 15), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 20), 1, 2)
                )),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("không khớp với Tổng số tiết học"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID07: Tiết bắt đầu nằm ngoài phạm vi 1..16 (startPeriod=17)")
    void test8_1_utcid07_startPeriodOutOfRange() {
        Course course = createCustomCourse("L81-07", 1, 3);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID07", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=1, totalPeriods=3; hệ thống chỉ có Tiết 1..16.";
        rec.inputs.put("courseConfig", "totalSessions=1, totalPeriods=3");
        rec.inputs.put("lessonList", "1 buổi học ngày 2026-09-10");
        rec.inputs.put("shiftAndPeriods", "startPeriod=17, numPeriods=3 (ngoài phạm vi 1..16)");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Tiết bắt đầu phải nằm trong khoảng 1 đến 16!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 17, 3)
                )),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("khoảng 1 đến 16"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID08: Buổi học vắt qua 2 ca Sáng và Chiều (Tiết 5-7)")
    void test8_1_utcid08_crossShiftLesson() {
        Course course = createCustomCourse("L81-08", 1, 3);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID08", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=1, totalPeriods=3; Ca Sáng là Tiết 1-6, Ca Chiều là Tiết 7-12.";
        rec.inputs.put("courseConfig", "totalSessions=1, totalPeriods=3");
        rec.inputs.put("lessonList", "1 buổi học ngày 2026-09-10");
        rec.inputs.put("shiftAndPeriods", "startPeriod=5, numPeriods=3 -> Tiết 5-7 (vắt qua Ca Sáng & Ca Chiều)");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Tiết 5–7 bị vắt qua nhiều ca học!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 5, 3)
                )),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("vắt qua nhiều ca học"),
                null);
    }

    @Test
    @DisplayName("8.1-UTCID09: Hai buổi học cùng ngày bị giao cắt khung tiết (Tiết 1-3 và Tiết 3-5)")
    void test8_1_utcid09_overlappingPeriodsSameDay() {
        Course course = createCustomCourse("L81-09", 2, 6);

        UtcCaseRecord rec = newLessonCreateRecord("UTCID09", "A");
        rec.precondition = "Lớp học phần cấu hình totalSessions=2, totalPeriods=6.";
        rec.inputs.put("courseConfig", "totalSessions=2, totalPeriods=6");
        rec.inputs.put("lessonList", "2 buổi cùng ngày 2026-09-10");
        rec.inputs.put("shiftAndPeriods", "Buổi 1: Tiết 1-3, Buổi 2: Tiết 3-5 (trùng Tiết 3)");
        rec.expectedReturn = "Fail";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Lịch học bị trùng khung giờ trong ngày 10/09/2026: Tiết 1-3 giao với Tiết 3-5!";

        CapturedExecution cap = executeDirect(
                () -> courseLessonService.createLessonsForCourse(course, List.of(
                        lessonDto(LocalDate.of(2026, 9, 10), 1, 3),
                        lessonDto(LocalDate.of(2026, 9, 10), 3, 3)
                )),
                Object::toString
        );

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn)
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("trùng khung giờ"),
                null);
    }

    // =========================================================================
    // 8.2 SỬA LỊCH BUỔI HỌC (UTCID01 .. UTCID08)
    // =========================================================================

    @Test
    @DisplayName("8.2-UTCID01: Admin dời Buổi 3 lên sớm nhất và tự động đánh lại thứ tự 1..3")
    void test8_2_utcid01_rescheduleAndReorderSuccess() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson3 = lessons.get(2); // 20/09/2026

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID01", "N");
        rec.precondition = "Đồng hồ hệ thống ở 01/09/2026 08:00; lớp có 3 buổi (10/09, 15/09, 20/09) đều chưa diễn ra; ADMIN đăng nhập.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson3.getId() + " (Buổi 3 - 20/09)");
        rec.inputs.put("lessonDate", "\"2026-09-05\"");
        rec.inputs.put("startPeriod", "7 (Ca Chiều, Tiết 7-9)");
        rec.inputs.put("lessonState & callerRole", "UPCOMING (chưa diễn ra), callerRole=\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Cập nhật 2 pha thành công, sắp xếp lại lessonOrder 1..3 [05/09, 10/09, 15/09]";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thành công (trả về danh sách 3 bản ghi)";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-05", "startPeriod", 7);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson3.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.isArray()
                        && c.jsonBody.size() == 3
                        && c.jsonBody.get(0).path("lessonOrder").asInt() == 1
                        && "2026-09-05".equals(c.jsonBody.get(0).path("lessonDate").asText())
                        && c.jsonBody.get(0).path("startPeriod").asInt() == 7
                        && c.jsonBody.get(1).path("lessonOrder").asInt() == 2
                        && "2026-09-10".equals(c.jsonBody.get(1).path("lessonDate").asText())
                        && c.jsonBody.get(2).path("lessonOrder").asInt() == 3
                        && "2026-09-15".equals(c.jsonBody.get(2).path("lessonDate").asText()),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID02: Đổi sang biên cuối Ca Tối (Tiết 14-16) ở ngày tương lai")
    void test8_2_utcid02_rescheduleToEveningUpperBoundary() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson3 = lessons.get(2);

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID02", "B");
        rec.precondition = "Đồng hồ ở 01/09/2026 08:00; Buổi 3 có thời lượng 3 tiết chưa diễn ra.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson3.getId());
        rec.inputs.put("lessonDate", "\"2026-09-25\"");
        rec.inputs.put("startPeriod", "14 (Tiết 14-16, biên cuối Ca Tối)");
        rec.inputs.put("lessonState & callerRole", "UPCOMING, callerRole=\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Buổi 3 chuyển sang ngày 2026-09-25, Tiết 14-16 (Ca Tối)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thành công (trả về danh sách 3 bản ghi)";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-25", "startPeriod", 14);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson3.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.isArray()
                        && c.jsonBody.get(2).path("startPeriod").asInt() == 14
                        && c.jsonBody.get(2).path("endPeriod").asInt() == 16,
                null);
    }

    @Test
    @DisplayName("8.2-UTCID03: Bỏ trống trường lessonDate khi sửa lịch buổi học")
    void test8_2_utcid03_blankLessonDate() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0);

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID03", "A");
        rec.precondition = "Tài khoản ADMIN đã xác thực; buổi học chưa diễn ra.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson1.getId());
        rec.inputs.put("lessonDate", "\"\" (bỏ trống)");
        rec.inputs.put("startPeriod", "1");
        rec.inputs.put("lessonState & callerRole", "UPCOMING, callerRole=\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Vui lòng chọn ngày học mới!";

        Map<String, Object> body = Map.of("lessonDate", "", "startPeriod", 1);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Vui lòng chọn ngày học mới"),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID04: Sửa lịch với lessonId không tồn tại")
    void test8_2_utcid04_lessonIdNotFound() throws Exception {
        seedStandardThreeLessons(activeCourse);

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID04", "A");
        rec.precondition = "Tài khoản ADMIN đã đăng nhập; lớp học phần tồn tại nhưng lessonId=999999 không tồn tại.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=999999");
        rec.inputs.put("lessonDate", "\"2026-09-25\"");
        rec.inputs.put("startPeriod", "1");
        rec.inputs.put("lessonState & callerRole", "Không tồn tại, callerRole=\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "Không tìm thấy buổi học: 999999";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-25", "startPeriod", 1);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/999999")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 404 && "ResourceNotFoundException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID05: Sửa buổi học đã bắt đầu / đã qua giờ học bị khóa")
    void test8_2_utcid05_cannotEditStartedOrPassedLesson() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0); // 10/09/2026 Tiết 1-3 (06:30 - 09:00)

        // Đặt đồng hồ sang 10/09/2026 09:30 (sau giờ bắt đầu Buổi 1)
        Instant afterLesson1Start = ZonedDateTime.of(LocalDate.of(2026, 9, 10), LocalTime.of(9, 30), VN_ZONE).toInstant();
        courseLessonService.setClock(Clock.fixed(afterLesson1Start, VN_ZONE));

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID05", "A");
        rec.precondition = "Đồng hồ ở 10/09/2026 09:30; Buổi 1 (10/09/2026, 06:30-09:00) đã diễn ra.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson1.getId());
        rec.inputs.put("lessonDate", "\"2026-09-25\"");
        rec.inputs.put("startPeriod", "1");
        rec.inputs.put("lessonState & callerRole", "COMPLETED (đã qua giờ bắt đầu), callerRole=\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalStateException";
        rec.expectedLogMessage = "Buổi học này đã diễn ra nên bị khóa, không thể chỉnh sửa thời gian!";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-25", "startPeriod", 1);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalStateException".equals(c.actualException)
                        && c.actualLogMessage.contains("đã diễn ra nên bị khóa"),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID06: Dời lịch buổi học sang thời điểm ở quá khứ so với đồng hồ hiện tại")
    void test8_2_utcid06_rescheduleToPastTime() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0);

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID06", "A");
        rec.precondition = "Đồng hồ hiện tại là 01/09/2026 08:00; Buổi 1 (10/09/2026) chưa diễn ra.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson1.getId());
        rec.inputs.put("lessonDate", "\"2026-08-25\" (quá khứ so với 01/09/2026)");
        rec.inputs.put("startPeriod", "1");
        rec.inputs.put("lessonState & callerRole", "UPCOMING, callerRole=\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Thời gian mới của buổi học phải nằm ở tương lai (sau thời điểm hiện tại)!";

        Map<String, Object> body = Map.of("lessonDate", "2026-08-25", "startPeriod", 1);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson1.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("phải nằm ở tương lai"),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID07: Dời lịch trùng khung tiết với buổi học khác cùng ngày của lớp")
    void test8_2_utcid07_rescheduleOverlappingAnotherLesson() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson3 = lessons.get(2); // dời vào 15/09/2026 Tiết 2-4 (trùng Buổi 2: 15/09 Tiết 1-3)

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID07", "A");
        rec.precondition = "Đồng hồ ở 01/09/2026 08:00; Buổi 2 đang xếp ngày 15/09/2026 Tiết 1-3.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson3.getId());
        rec.inputs.put("lessonDate", "\"2026-09-15\" (cùng ngày với Buổi 2)");
        rec.inputs.put("startPeriod", "2 (Tiết 2-4 giao cắt với Tiết 1-3 của Buổi 2)");
        rec.inputs.put("lessonState & callerRole", "UPCOMING, callerRole=\"ADMIN\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Khung giờ mới (Ngày 15/09/2026, Tiết 2-4) bị trùng với Buổi 2 (Tiết 1-3)!";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-15", "startPeriod", 2);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson3.getId())
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("bị trùng với Buổi 2"),
                null);
    }

    @Test
    @DisplayName("8.2-UTCID08: Tài khoản LECTURER gọi API sửa lịch buổi học bị chặn 403")
    void test8_2_utcid08_lecturerForbiddenToUpdateSchedule() throws Exception {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson3 = lessons.get(2);

        UtcCaseRecord rec = newLessonUpdateRecord("UTCID08", "A");
        rec.precondition = "Người gọi đăng nhập bằng tài khoản LECTURER thay vì ADMIN.";
        rec.inputs.put("courseId & lessonId", "courseId=" + activeCourse.getId() + ", lessonId=" + lesson3.getId());
        rec.inputs.put("lessonDate", "\"2026-09-25\"");
        rec.inputs.put("startPeriod", "7");
        rec.inputs.put("lessonState & callerRole", "UPCOMING, callerRole=\"LECTURER\"");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "HttpStatus403";
        rec.expectedLogMessage = "Từ chối truy cập do chỉ ADMIN được phép thay đổi lịch học";

        Map<String, Object> body = Map.of("lessonDate", "2026-09-25", "startPeriod", 7);
        CapturedExecution cap = executeMvc(put("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + lesson3.getId())
                .header("Authorization", bearer(lecturer1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    // =========================================================================
    // 8.3 XOÁ BUỔI HỌC & ĐÓNG PHIÊN BUỔI HỌC (UTCID01 .. UTCID06)
    // =========================================================================

    @Test
    @DisplayName("8.3-UTCID01: Xoá toàn bộ lịch buổi học chưa điểm danh theo courseId")
    void test8_3_utcid01_deleteAllLessonsByCourseId() {
        seedStandardThreeLessons(activeCourse);

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID01", "N");
        rec.precondition = "Lớp học phần có 3 buổi học chưa gắn bất kỳ phiên điểm danh nào.";
        rec.inputs.put("targetLessonOrSession", "courseId=" + activeCourse.getId() + " (deleteByCourseId)");
        rec.inputs.put("sessionState", "Chưa tạo phiên điểm danh (NONE)");
        rec.inputs.put("callerRole", "Direct Repository Call (ADMIN/System)");
        rec.expectedReturn = "Success - Xoá sạch 3 buổi học, số buổi còn lại = 0";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Deleted all lessons for course, remaining=0";

        CapturedExecution cap = executeDirect(() -> {
            courseLessonRepository.deleteByCourseId(activeCourse.getId());
            courseLessonRepository.flush();
            return courseLessonRepository.countByCourseId(activeCourse.getId());
        }, remaining -> "Deleted all lessons for course, remaining=" + remaining);

        recordAndVerify(RECORDS, rec, cap,
                c -> "Success".equals(c.actualReturn) && c.actualLogMessage.contains("remaining=0"),
                null);
    }

    @Test
    @DisplayName("8.3-UTCID02: Giảng viên phụ trách đóng sớm phiên buổi học đang ACTIVE")
    void test8_3_utcid02_lecturerCloseActiveSession() {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0); // 10/09/2026 Tiết 1-3 (06:30 - 09:00)

        Instant inLessonNow = ZonedDateTime.of(LocalDate.of(2026, 9, 10), LocalTime.of(7, 0), VN_ZONE).toInstant();
        courseLessonService.setClock(Clock.fixed(inLessonNow, VN_ZONE));

        ClassSession session = new ClassSession(
                activeCourse, lecturer1, inLessonNow.minus(5, ChronoUnit.MINUTES),
                UUID.randomUUID().toString(), inLessonNow.plus(10, ChronoUnit.MINUTES));
        session.setLesson(lesson1);
        session = classSessionRepository.saveAndFlush(session);

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID02", "N");
        rec.precondition = "Phiên điểm danh của Buổi 1 đang ACTIVE trong khung giờ học; Giảng viên phụ trách (lecturer1) đăng nhập.";
        rec.inputs.put("targetLessonOrSession", "sessionId=\"" + session.getId() + "\"");
        rec.inputs.put("sessionState", "\"ACTIVE\" (chưa từng gia hạn)");
        rec.inputs.put("callerRole", "\"LECTURER\" (giảng viên phụ trách lớp)");
        rec.expectedReturn = "Success (HTTP 200) - Chuyển trạng thái phiên sang EXPIRED (cho phép mở lại trong giờ học) hoặc CLOSED";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo phiên QR thành công (status=EXPIRED)";

        CapturedExecution cap = executeMvc(put("/api/sessions/" + session.getId() + "/close")
                .header("Authorization", bearer(lecturer1)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && ("EXPIRED".equals(c.jsonBody.path("status").asText())
                        || "CLOSED".equals(c.jsonBody.path("status").asText())),
                null);
    }

    @Test
    @DisplayName("8.3-UTCID03: Đóng phiên buổi học đang ở trạng thái REOPENED chuyển hẳn sang CLOSED")
    void test8_3_utcid03_closeReopenedSessionBecomesClosed() {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0);

        Instant inLessonNow = ZonedDateTime.of(LocalDate.of(2026, 9, 10), LocalTime.of(7, 30), VN_ZONE).toInstant();
        courseLessonService.setClock(Clock.fixed(inLessonNow, VN_ZONE));

        ClassSession session = new ClassSession(
                activeCourse, lecturer1, inLessonNow.minus(25, ChronoUnit.MINUTES),
                UUID.randomUUID().toString(), inLessonNow.plus(10, ChronoUnit.MINUTES));
        session.setLesson(lesson1);
        session.setOriginalExpiredAt(inLessonNow.minus(10, ChronoUnit.MINUTES));
        session.setReopenedAt(inLessonNow.minus(5, ChronoUnit.MINUTES));
        session.setStatus(SessionStatus.REOPENED);
        session = classSessionRepository.saveAndFlush(session);

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID03", "B");
        rec.precondition = "Phiên điểm danh gắn Buổi 1 đang ở trạng thái REOPENED (đã dùng lượt gia hạn); Giảng viên phụ trách đăng nhập.";
        rec.inputs.put("targetLessonOrSession", "sessionId=\"" + session.getId() + "\"");
        rec.inputs.put("sessionState", "\"REOPENED\"");
        rec.inputs.put("callerRole", "\"LECTURER\" (giảng viên phụ trách)");
        rec.expectedReturn = "Success (HTTP 200) - Phiên chuyển hẳn sang trạng thái CLOSED";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo phiên QR thành công (status=CLOSED)";

        CapturedExecution cap = executeMvc(put("/api/sessions/" + session.getId() + "/close")
                .header("Authorization", bearer(lecturer1)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "CLOSED".equals(c.jsonBody.path("status").asText()),
                null);
    }

    @Test
    @DisplayName("8.3-UTCID04: Giảng viên khác cố đóng phiên điểm danh của lớp không phụ trách")
    void test8_3_utcid04_otherLecturerCloseSessionForbidden() {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson lesson1 = lessons.get(0);

        Instant inLessonNow = ZonedDateTime.of(LocalDate.of(2026, 9, 10), LocalTime.of(7, 0), VN_ZONE).toInstant();
        courseLessonService.setClock(Clock.fixed(inLessonNow, VN_ZONE));

        ClassSession session = new ClassSession(
                activeCourse, lecturer1, inLessonNow,
                UUID.randomUUID().toString(), inLessonNow.plus(15, ChronoUnit.MINUTES));
        session.setLesson(lesson1);
        session = classSessionRepository.saveAndFlush(session);

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID04", "A");
        rec.precondition = "Phiên điểm danh thuộc lớp do lecturer1 phụ trách; người gọi là lecturer2 (không phụ trách lớp).";
        rec.inputs.put("targetLessonOrSession", "sessionId=\"" + session.getId() + "\"");
        rec.inputs.put("sessionState", "\"ACTIVE\"");
        rec.inputs.put("callerRole", "\"LECTURER\" (lecturer2 - không sở hữu lớp)");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "AccessDeniedException";
        rec.expectedLogMessage = "Bạn không có quyền đóng phiên điểm danh của giảng viên khác!";

        CapturedExecution cap = executeMvc(put("/api/sessions/" + session.getId() + "/close")
                .header("Authorization", bearer(lecturer2)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403 && "AccessDeniedException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("8.3-UTCID05: Xoá vật lý buổi học đã gắn phiên điểm danh bị chặn bởi khóa ngoại")
    void test8_3_utcid05_deleteLessonWithSessionForeignKeyProtected() {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        Long targetLessonId = lessons.get(0).getId();

        Instant sessionTime = ZonedDateTime.of(LocalDate.of(2026, 9, 10), LocalTime.of(7, 0), VN_ZONE).toInstant();
        ClassSession session = new ClassSession(
                activeCourse, lecturer1, sessionTime,
                UUID.randomUUID().toString(), sessionTime.plus(15, ChronoUnit.MINUTES));
        session.setLesson(lessons.get(0));
        classSessionRepository.saveAndFlush(session);

        // Tách thực thể khỏi PersistenceContext để câu lệnh DELETE thực thi trực tiếp xuống CSDL và kích hoạt ràng buộc khóa ngoại
        entityManager.flush();
        entityManager.clear();

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID05", "A");
        rec.precondition = "Buổi học (lessonId=" + targetLessonId + ") đã gắn liên kết khóa ngoại từ bản ghi phiên điểm danh ClassSession.";
        rec.inputs.put("targetLessonOrSession", "lessonId=" + targetLessonId + " (deleteById + flush)");
        rec.inputs.put("sessionState", "Đã gắn ClassSession trong bảng class_sessions");
        rec.inputs.put("callerRole", "Direct Repository Call");
        rec.expectedReturn = "Fail - CSDL từ chối xóa để bảo toàn dữ liệu phiên điểm danh";
        rec.expectedException = "DataIntegrityViolationException";
        rec.expectedLogMessage = "Vi phạm ràng buộc toàn vẹn khóa ngoại (Referential integrity constraint violation)";

        CapturedExecution cap = executeDirect(() -> {
            courseLessonRepository.deleteById(targetLessonId);
            courseLessonRepository.flush();
            return "Deleted";
        }, Object::toString);

        recordAndVerify(RECORDS, rec, cap,
                c -> "Fail".equals(c.actualReturn) && "DataIntegrityViolationException".equals(c.actualException),
                null);
    }

    @Test
    @DisplayName("8.3-UTCID06: Admin gọi REST API DELETE lẻ một buổi học chưa diễn ra")
    void test8_3_utcid06_restDeleteSingleLessonEndpoint() {
        List<CourseLesson> lessons = seedStandardThreeLessons(activeCourse);
        CourseLesson upcomingLesson = lessons.get(2);

        UtcCaseRecord rec = newLessonDeleteAndCloseRecord("UTCID06", "N");
        rec.precondition = "Tài khoản ADMIN đã xác thực; Buổi 3 (20/09/2026) chưa diễn ra và chưa có phiên điểm danh.";
        rec.inputs.put("targetLessonOrSession", "DELETE /api/admin/courses/" + activeCourse.getId() + "/lessons/" + upcomingLesson.getId());
        rec.inputs.put("sessionState", "UPCOMING (chưa có phiên QR)");
        rec.inputs.put("callerRole", "\"ADMIN\"");
        rec.expectedReturn = "Success (HTTP 200) - Xoá lẻ thành công buổi học chưa diễn ra và cập nhật lại tổng buổi/tiết";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Xoá buổi học thành công";
        rec.note = "Phát hiện thiếu sót chức năng: CourseLessonController hiện chưa cung cấp REST endpoint DELETE lẻ từng buổi học.";

        CapturedExecution cap = executeMvc(delete("/api/admin/courses/" + activeCourse.getId() + "/lessons/" + upcomingLesson.getId())
                .header("Authorization", bearer(adminUser)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200,
                "DEF-LESSON-01");
    }

    // =========================================================================
    // 9.1 TẠO / MỞ CUỘC HỘI THOẠI (UTCID01 .. UTCID07)
    // =========================================================================

    @Test
    @DisplayName("9.1-UTCID01: Sinh viên trong lớp khởi tạo hội thoại với Giảng viên phụ trách")
    void test9_1_utcid01_studentCreatesConversationWithLecturer() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID01", "N");
        rec.precondition = "Sinh viên student1 đã ghi danh vào lớp activeCourse do giảng viên lecturer1 phụ trách; học kỳ đang còn hiệu lực.";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "student1 (role=STUDENT, đã ghi danh)");
        rec.inputs.put("targetUser", "lecturer1 (role=LECTURER, phụ trách lớp)");
        rec.inputs.put("semesterState", "Đang hoạt động (chưa kết thúc)");
        rec.expectedReturn = "Success (HTTP 200) - Trả về conversationId hợp lệ";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Mở/tạo hội thoại thành công";

        Map<String, Object> payload = Map.of(
                "courseId", activeCourse.getId(),
                "targetUserId", lecturer1.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("conversationId").asLong() > 0,
                null);
    }

    @Test
    @DisplayName("9.1-UTCID02: Giảng viên phụ trách mở lại hội thoại với Sinh viên trả về đúng conversationId cũ")
    void test9_1_utcid02_lecturerReopensExistingConversation() throws Exception {
        Conversation existing = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());
        Long existingId = existing.getId();

        UtcCaseRecord rec = newChatConversationRecord("UTCID02", "N");
        rec.precondition = "Cuộc hội thoại giữa student1 và lecturer1 ở lớp activeCourse đã tồn tại (conversationId=" + existingId + ").";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "lecturer1 (role=LECTURER, phụ trách lớp)");
        rec.inputs.put("targetUser", "student1 (role=STUDENT, trong lớp)");
        rec.inputs.put("semesterState", "Đang hoạt động");
        rec.expectedReturn = "Success (HTTP 200) - Trả về đúng conversationId=" + existingId + " (không tạo bản ghi trùng)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Mở/tạo hội thoại thành công (conversationId=" + existingId + ")";

        Map<String, Object> payload = Map.of(
                "courseId", activeCourse.getId(),
                "targetUserId", student1.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(lecturer1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("conversationId").asLong() == existingId,
                null);
    }

    @Test
    @DisplayName("9.1-UTCID03: Tạo hội thoại thiếu targetUserId (null)")
    void test9_1_utcid03_missingTargetUserId() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID03", "A");
        rec.precondition = "Sinh viên student1 đã xác thực JWT; payload không truyền targetUserId.";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "student1 (role=STUDENT)");
        rec.inputs.put("targetUser", "null (thiếu targetUserId)");
        rec.inputs.put("semesterState", "Đang hoạt động");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "HttpStatus400";
        rec.expectedLogMessage = "Thiếu thông tin lớp học phần hoặc người nhận";

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("courseId", activeCourse.getId());
        payload.put("targetUserId", null);

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && c.actualLogMessage.contains("Thiếu thông tin lớp học phần hoặc người nhận"),
                null);
    }

    @Test
    @DisplayName("9.1-UTCID04: Tài khoản ADMIN gọi tạo hội thoại với Giảng viên bị từ chối")
    void test9_1_utcid04_adminCannotCreateConversation() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID04", "A");
        rec.precondition = "Tài khoản ADMIN đăng nhập và yêu cầu tạo hội thoại với lecturer1.";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "adminUser (role=ADMIN)");
        rec.inputs.put("targetUser", "lecturer1 (role=LECTURER)");
        rec.inputs.put("semesterState", "Đang hoạt động");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Hệ thống chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên trong lớp học phần";

        Map<String, Object> payload = Map.of(
                "courseId", activeCourse.getId(),
                "targetUserId", lecturer1.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(adminUser))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Hệ thống chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên"),
                null);
    }

    @Test
    @DisplayName("9.1-UTCID05: Sinh viên ngoài lớp (chưa ghi danh) cố tạo hội thoại với Giảng viên")
    void test9_1_utcid05_unenrolledStudentCannotChat() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID05", "A");
        rec.precondition = "Sinh viên studentUnenrolled chưa đăng ký vào lớp học phần activeCourse.";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "studentUnenrolled (role=STUDENT, chưa ghi danh)");
        rec.inputs.put("targetUser", "lecturer1 (role=LECTURER, phụ trách lớp)");
        rec.inputs.put("semesterState", "Đang hoạt động");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Bạn chỉ có thể nhắn tin cho Giảng viên nếu bạn có trong danh sách lớp học phần này";

        Map<String, Object> payload = Map.of(
                "courseId", activeCourse.getId(),
                "targetUserId", lecturer1.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(studentUnenrolled))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("danh sách lớp học phần"),
                null);
    }

    @Test
    @DisplayName("9.1-UTCID06: Sinh viên tạo hội thoại với Giảng viên khác không phụ trách lớp")
    void test9_1_utcid06_wrongCourseLecturer() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID06", "A");
        rec.precondition = "Sinh viên student1 thuộc lớp activeCourse (do lecturer1 dạy), nhưng truyền targetUserId là lecturer2.";
        rec.inputs.put("courseId", String.valueOf(activeCourse.getId()));
        rec.inputs.put("currentUser", "student1 (role=STUDENT, đã ghi danh)");
        rec.inputs.put("targetUser", "lecturer2 (role=LECTURER, không phụ trách lớp)");
        rec.inputs.put("semesterState", "Đang hoạt động");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Người nhận không phải là Giảng viên phụ trách lớp học phần này";

        Map<String, Object> payload = Map.of(
                "courseId", activeCourse.getId(),
                "targetUserId", lecturer2.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Giảng viên phụ trách"),
                null);
    }

    @Test
    @DisplayName("9.1-UTCID07: Không cho phép tạo cuộc hội thoại mới khi học kỳ của lớp đã kết thúc")
    void test9_1_utcid07_cannotCreateConversationInEndedSemester() throws Exception {
        UtcCaseRecord rec = newChatConversationRecord("UTCID07", "A");
        rec.precondition = "Lớp endedCourse thuộc học kỳ HK2-2023-2024 (endDate=2024-06-30 đã kết thúc); student1 đã ghi danh.";
        rec.inputs.put("courseId", String.valueOf(endedCourse.getId()));
        rec.inputs.put("currentUser", "student1 (role=STUDENT)");
        rec.inputs.put("targetUser", "lecturer1 (role=LECTURER)");
        rec.inputs.put("semesterState", "Đã kết thúc (endDate < hôm nay)");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Học kỳ của lớp học phần này đã kết thúc. Không thể tạo cuộc trò chuyện mới";

        Map<String, Object> payload = Map.of(
                "courseId", endedCourse.getId(),
                "targetUserId", lecturer1.getId()
        );

        CapturedExecution cap = executeMvc(post("/api/messages/conversations")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(payload)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("đã kết thúc"),
                null);
    }

    // =========================================================================
    // 9.2 GỬI, XEM & ĐÁNH DẤU ĐÃ ĐỌC TIN NHẮN (UTCID01 .. UTCID09)
    // =========================================================================

    @Test
    @DisplayName("9.2-UTCID01: Sinh viên gửi tin nhắn qua REST theo conversationId và phát tán WebSocket")
    void test9_2_utcid01_sendMessageByConversationIdSuccess() throws Exception {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());

        UtcCaseRecord rec = newChatMessageRecord("UTCID01", "N");
        rec.precondition = "Cuộc hội thoại (id=" + conv.getId() + ") giữa student1 và lecturer1 đang hoạt động.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId());
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "\"Em chào thầy, em xin hỏi bài tập nhóm ạ!\"");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Success (HTTP 200) - Lưu tin nhắn và ghi log Broadcasted message qua WebSocket";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Broadcasted message via WebSocket";

        SendMessageRequest req = new SendMessageRequest(conv.getId(), "Em chào thầy, em xin hỏi bài tập nhóm ạ!");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "Em chào thầy, em xin hỏi bài tập nhóm ạ!".equals(c.jsonBody.path("content").asText())
                        && c.slf4jLogs.stream().anyMatch(l -> l.contains("Broadcasted message")),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID02: Giảng viên gửi tin nhắn trực tiếp theo (courseId, recipientId) và Sinh viên đánh dấu đã đọc")
    void test9_2_utcid02_lecturerSendDirectAndStudentMarkAsRead() throws Exception {
        UtcCaseRecord rec = newChatMessageRecord("UTCID02", "N");
        rec.precondition = "Lớp activeCourse đang hoạt động; lecturer1 phụ trách lớp và student1 đã ghi danh (chưa có hội thoại trước đó).";
        rec.inputs.put("conversationOrCourseTarget", "courseId=" + activeCourse.getId() + ", recipientId=" + student1.getId());
        rec.inputs.put("sender", "lecturer1 gửi tin -> student1 đánh dấu đã đọc");
        rec.inputs.put("content", "\"Thầy gửi tài liệu ôn tập chương 3 nhé.\"");
        rec.inputs.put("channel", "POST /api/messages/send & PUT /api/messages/conversations/{id}/read");
        rec.expectedReturn = "Success (HTTP 200) - Tự tạo hội thoại, gửi tin thành công và đánh dấu đã đọc (unread=0)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã đánh dấu đã đọc";

        SendMessageRequest sendReq = new SendMessageRequest(
                activeCourse.getId(), student1.getId(), "Thầy gửi tài liệu ôn tập chương 3 nhé.");

        CapturedExecution sendCap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(lecturer1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(sendReq)));

        Long convId = sendCap.jsonBody != null ? sendCap.jsonBody.path("conversationId").asLong() : -1L;

        CapturedExecution readCap = executeMvc(put("/api/messages/conversations/" + convId + "/read")
                .header("Authorization", bearer(student1)));

        long unreadRemaining = convId > 0
                ? messageRepository.countByConversationIdAndSenderIdNotAndIsReadFalse(convId, student1.getId())
                : -1L;

        // Kết hợp thông điệp log của cả 2 bước vào kết quả thực thi để báo cáo đầy đủ
        sendCap.actualLogMessage = sendCap.actualLogMessage + " | MarkRead: " + readCap.actualLogMessage + " (unread=" + unreadRemaining + ")";

        recordAndVerify(RECORDS, rec, sendCap,
                c -> c.httpStatus == 200
                        && readCap.httpStatus == 200
                        && convId > 0
                        && unreadRemaining == 0,
                null);
    }

    @Test
    @DisplayName("9.2-UTCID03: Nội dung biên tối thiểu 1 ký tự kèm khoảng trắng hai đầu tự động được trim")
    void test9_2_utcid03_minOneCharTrimmedContent() throws Exception {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());

        UtcCaseRecord rec = newChatMessageRecord("UTCID03", "B");
        rec.precondition = "Cuộc hội thoại (id=" + conv.getId() + ") đang hoạt động.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId());
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "\"  A  \" (1 ký tự kèm khoảng trắng hai đầu)");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Success (HTTP 200) - Cắt khoảng trắng hai đầu, content lưu và trả về là \"A\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Gửi tin nhắn thành công: \"A\"";

        SendMessageRequest req = new SendMessageRequest(conv.getId(), "  A  ");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "A".equals(c.jsonBody.path("content").asText()),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID04: Nội dung tin nhắn dài biên lớn 2000 ký tự")
    void test9_2_utcid04_longMessage2000Chars() throws Exception {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());
        String longText = "N".repeat(2000);

        UtcCaseRecord rec = newChatMessageRecord("UTCID04", "B");
        rec.precondition = "Cuộc hội thoại (id=" + conv.getId() + ") đang hoạt động; cột content kiểu TEXT.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId());
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "Chuỗi 2000 ký tự 'N'");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Success (HTTP 200) - Lưu đầy đủ tin nhắn có độ dài 2000 ký tự";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Gửi tin nhắn dài 2000 ký tự thành công";

        SendMessageRequest req = new SendMessageRequest(conv.getId(), longText);

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("content").asText().length() == 2000,
                null);
    }

    @Test
    @DisplayName("9.2-UTCID05: Nội dung tin nhắn chỉ chứa khoảng trắng bị từ chối bởi @NotBlank")
    void test9_2_utcid05_blankContentRejected() throws Exception {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());

        UtcCaseRecord rec = newChatMessageRecord("UTCID05", "A");
        rec.precondition = "Cuộc hội thoại (id=" + conv.getId() + ") đang hoạt động.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId());
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "\"   \" (chỉ chứa khoảng trắng)");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Nội dung tin nhắn không được để trống";

        SendMessageRequest req = new SendMessageRequest(conv.getId(), "   ");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Nội dung tin nhắn không được để trống"),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID06: Không truyền cả conversationId lẫn (courseId, recipientId)")
    void test9_2_utcid06_missingTargetConversationAndRecipient() throws Exception {
        UtcCaseRecord rec = newChatMessageRecord("UTCID06", "A");
        rec.precondition = "Sinh viên student1 đã xác thực JWT; request chỉ có content, thiếu đích nhận.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=null, courseId=null, recipientId=null");
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "\"Tin nhắn không có người nhận\"");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Cần cung cấp conversationId hoặc courseId và recipientId";

        SendMessageRequest req = new SendMessageRequest();
        req.setContent("Tin nhắn không có người nhận");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Cần cung cấp conversationId"),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID07: Sinh viên khác không thuộc hội thoại cố gửi tin nhắn vào conversationId")
    void test9_2_utcid07_nonParticipantCannotSendMessage() throws Exception {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());

        UtcCaseRecord rec = newChatMessageRecord("UTCID07", "A");
        rec.precondition = "Cuộc hội thoại (id=" + conv.getId() + ") thuộc về cặp (student1, lecturer1); người gửi là student2.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId() + " (của student1)");
        rec.inputs.put("sender", "student2 (không tham gia hội thoại này)");
        rec.inputs.put("content", "\" Gửi ké vào hội thoại người khác \"");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Bạn không tham gia cuộc hội thoại này";

        SendMessageRequest req = new SendMessageRequest(conv.getId(), "Gửi ké vào hội thoại người khác");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student2))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Bạn không tham gia cuộc hội thoại này"),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID08: Khóa gửi tin nhắn mới vào cuộc hội thoại khi học kỳ của lớp đã kết thúc")
    void test9_2_utcid08_cannotSendMessageInEndedSemester() throws Exception {
        Conversation endedConv = conversationRepository.saveAndFlush(new Conversation(endedCourse, student1, lecturer1));

        UtcCaseRecord rec = newChatMessageRecord("UTCID08", "A");
        rec.precondition = "Cuộc hội thoại (id=" + endedConv.getId() + ") thuộc lớp endedCourse có học kỳ đã kết thúc (endDate=2024-06-30).";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + endedConv.getId() + " (học kỳ đã kết thúc)");
        rec.inputs.put("sender", "student1 (role=STUDENT)");
        rec.inputs.put("content", "\"Thầy ơi em xin phúc khảo điểm chuyên cần\"");
        rec.inputs.put("channel", "HTTP POST /api/messages/send");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không thể gửi tin nhắn mới";

        SendMessageRequest req = new SendMessageRequest(endedConv.getId(), "Thầy ơi em xin phúc khảo điểm chuyên cần");

        CapturedExecution cap = executeMvc(post("/api/messages/send")
                .header("Authorization", bearer(student1))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("chế độ chỉ xem, không thể gửi tin nhắn mới"),
                null);
    }

    @Test
    @DisplayName("9.2-UTCID09: WebSocket STOMP từ chối an toàn gói tin không có Principal xác thực")
    void test9_2_utcid09_websocketNullPrincipalIgnoredWithWarning() {
        Conversation conv = messageService.getOrCreateConversation(activeCourse.getId(), student1.getId(), lecturer1.getId());

        UtcCaseRecord rec = newChatMessageRecord("UTCID09", "A");
        rec.precondition = "Kết nối WebSocket gửi gói tin tới /app/chat.send nhưng Principal xác thực là null.";
        rec.inputs.put("conversationOrCourseTarget", "conversationId=" + conv.getId());
        rec.inputs.put("sender", "principal=null (chưa xác thực)");
        rec.inputs.put("content", "\"Tin nhắn giả mạo qua WebSocket\"");
        rec.inputs.put("channel", "WebSocket STOMP ChatWebSocketController.handleChatMessage");
        rec.expectedReturn = "Success (Bỏ qua gói tin an toàn, không lưu DB và không crash)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Unauthorized WebSocket message attempt";

        SendMessageRequest wsReq = new SendMessageRequest(conv.getId(), "Tin nhắn giả mạo qua WebSocket");

        CapturedExecution cap = executeDirect(() -> {
            chatWebSocketController.handleChatMessage(wsReq, null);
            return "Ignored unauthorized WebSocket message";
        }, Object::toString);

        boolean noMessageSaved = messageRepository.findByConversationIdOrderByCreatedAtAsc(conv.getId()).isEmpty();
        recordAndVerify(RECORDS, rec, cap,
                c -> "None".equals(c.actualException)
                        && noMessageSaved
                        && c.slf4jLogs.stream().anyMatch(l -> l.contains("Unauthorized WebSocket message attempt")),
                null);
    }
}
