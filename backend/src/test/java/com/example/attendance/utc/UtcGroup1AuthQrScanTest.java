package com.example.attendance.utc;

import com.example.attendance.dto.AttendanceRequest;
import com.example.attendance.dto.CreateSessionRequest;
import com.example.attendance.dto.LoginRequest;
import com.example.attendance.dto.SessionResponse;
import com.example.attendance.entity.ClassGroup;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.CourseLesson;
import com.example.attendance.entity.Department;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.Semester;
import com.example.attendance.entity.StudentEnrollment;
import com.example.attendance.entity.Subject;
import com.example.attendance.entity.User;
import com.example.attendance.service.CourseLessonService;
import com.example.attendance.service.SessionService;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.http.MediaType;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Bộ kiểm thử tự động UTC Nhóm 1 (34 test cases):
 * 1. Đăng nhập (UTCID01..UTCID10)
 * 2. Tạo mã QR (UTCID01..UTCID11)
 * 3. Quét mã QR (UTCID01..UTCID13)
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class UtcGroup1AuthQrScanTest extends UtcBaseIntegrationTest {

    private static final List<UtcCaseRecord> RECORDS = Collections.synchronizedList(new ArrayList<>());

    private LocalDate lessonDate;

    @BeforeEach
    void setUpClock() {
        lessonDate = LocalDate.now(CourseLessonService.VN_ZONE);
        fixClockAt(lessonDate, LocalTime.of(7, 0));
    }

    @AfterEach
    void resetClock() {
        courseLessonService.setClock(null);
    }

    @AfterAll
    static void exportJson() {
        writeRecordsToFile("group1.json", RECORDS);
    }

    private void fixClockAt(LocalDate date, LocalTime time) {
        Instant fixedInstant = ZonedDateTime.of(date, time, CourseLessonService.VN_ZONE).toInstant();
        courseLessonService.setClock(Clock.fixed(fixedInstant, CourseLessonService.VN_ZONE));
    }

    private UtcCaseRecord baseLoginRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "1. Đăng nhập";
        rec.functionCode = "AuthController.login / AuthService.login";
        rec.functionName = "Đăng nhập hệ thống";
        rec.linesOfCode = 36;
        rec.testRequirement = "Kiểm tra xác thực tài khoản bằng email và mật khẩu, kiểm tra ràng buộc định dạng dữ liệu đầu vào, trạng thái khóa tài khoản và cấp phát JWT token.";
        rec.utcid = utcid;
        rec.type = type;
        rec.note = "";
        return rec;
    }

    private UtcCaseRecord baseCreateQrRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "2. Tạo mã QR";
        rec.functionCode = "SessionService.createSession & QrCodeService.generateQrCodeImage";
        rec.functionName = "Tạo phiên điểm danh và sinh mã QR";
        rec.linesOfCode = 109;
        rec.testRequirement = "Kiểm tra giảng viên khởi tạo phiên điểm danh gắn với khung giờ buổi học, giới hạn 1 mã QR/buổi, cấu hình GPS Geofencing và kết xuất ảnh PNG mã QR.";
        rec.utcid = utcid;
        rec.type = type;
        rec.note = "";
        return rec;
    }

    private UtcCaseRecord baseScanQrRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "3. Quét mã QR";
        rec.functionCode = "AttendanceController.submitAttendance / AttendanceService.recordAttendance";
        rec.functionName = "Quét mã QR điểm danh sinh viên";
        rec.linesOfCode = 88;
        rec.testRequirement = "Kiểm tra sinh viên quét mã QR / nhập mã PIN điểm danh, đối chiếu danh sách lớp, khoảng cách GPS Haversine, chống điểm danh hộ theo Device ID và chống điểm danh trùng.";
        rec.utcid = utcid;
        rec.type = type;
        rec.note = "";
        return rec;
    }

    private static class CourseFixture {
        Department dept;
        Subject subject;
        Semester semester;
        User lecturer;
        Course course;
        CourseLesson lesson1;
    }

    private CourseFixture seedActiveCourseWithMorningLesson() {
        CourseFixture f = new CourseFixture();
        f.dept = seedDepartment("CNTT", "Công nghệ Thông tin");
        f.subject = seedSubject("INT3101", "Công nghệ phần mềm", f.dept, 3);
        f.semester = seedSemester("HK1 2026-2027", lessonDate.minusMonths(1), lessonDate.plusMonths(3));
        f.lecturer = seedUser("TS. Nguyễn Văn Giảng", "gv.cntt@iuh.edu.vn", "Pass@123", Role.LECTURER, "0912345678", null, true);
        f.course = courseRepository.saveAndFlush(
                new Course(f.subject, "DHKTPM17A - Nhóm 1", "LHP3101", f.semester, f.lecturer, 15));
        f.lesson1 = courseLessonRepository.saveAndFlush(
                new CourseLesson(f.course, 1, lessonDate, 3, 1));
        courseLessonRepository.saveAndFlush(
                new CourseLesson(f.course, 2, lessonDate.plusDays(7), 3, 1));
        return f;
    }

    private StudentEnrollment enrollStudent(Course course, User student) {
        return studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(course, student));
    }

    // =========================================================================
    // 1. CHỨC NĂNG ĐĂNG NHẬP (UTCID01 .. UTCID10)
    // =========================================================================

    @Test
    @Order(1)
    @DisplayName("1. Đăng nhập - UTCID01 (N): Sinh viên hợp lệ có gán ClassGroup đăng nhập thành công")
    void login_UTCID01_validStudentWithClassGroup() throws Exception {
        Department dept = seedDepartment("CNTT", "Công nghệ Thông tin");
        ClassGroup nominalClass = seedNominalClass("DHKTPM17A", dept);
        User student = seedUser("Nguyễn Văn Sinh Viên", "sv01@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0901234567", "21000001", true);
        student.setClassGroup(nominalClass);
        userRepository.saveAndFlush(student);

        UtcCaseRecord rec = baseLoginRecord("UTCID01", "N");
        rec.precondition = "Tài khoản sinh viên \"sv01@student.iuh.edu.vn\" tồn tại, đang hoạt động (status=true) và được gán lớp danh nghĩa DHKTPM17A.";
        rec.inputs.put("email", "\"sv01@student.iuh.edu.vn\"");
        rec.inputs.put("password", "\"Pass@123\"");
        rec.inputs.put("accountStatus", "true (STUDENT, ClassGroup=DHKTPM17A)");
        rec.expectedReturn = "Success (HTTP 200), trả về JWT accessToken hợp lệ và role=\"STUDENT\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đăng nhập thành công, trả về hồ sơ sinh viên kèm lớp danh nghĩa DHKTPM17A";

        LoginRequest req = new LoginRequest("sv01@student.iuh.edu.vn", "Pass@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "STUDENT".equals(c.jsonBody.path("role").asText())
                        && !c.jsonBody.path("accessToken").asText().isBlank()
                        && "DHKTPM17A".equals(c.jsonBody.path("classGroupName").asText()),
                "DEF-LOGIN-01");
    }

    @Test
    @Order(2)
    @DisplayName("1. Đăng nhập - UTCID02 (N): Quản trị viên hợp lệ đăng nhập thành công")
    void login_UTCID02_validAdmin() throws Exception {
        seedUser("Quản trị hệ thống", "admin@iuh.edu.vn", "Admin@123",
                Role.ADMIN, "0909999999", null, true);

        UtcCaseRecord rec = baseLoginRecord("UTCID02", "N");
        rec.precondition = "Tài khoản quản trị viên \"admin@iuh.edu.vn\" tồn tại trong CSDL và đang hoạt động (status=true).";
        rec.inputs.put("email", "\"admin@iuh.edu.vn\"");
        rec.inputs.put("password", "\"Admin@123\"");
        rec.inputs.put("accountStatus", "true (ADMIN)");
        rec.expectedReturn = "Success (HTTP 200), trả về JWT accessToken hợp lệ và role=\"ADMIN\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đăng nhập thành công với vai trò ADMIN";

        LoginRequest req = new LoginRequest("admin@iuh.edu.vn", "Admin@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "ADMIN".equals(c.jsonBody.path("role").asText())
                        && !c.jsonBody.path("accessToken").asText().isBlank(),
                "DEF-LOGIN-02");
    }

    @Test
    @Order(3)
    @DisplayName("1. Đăng nhập - UTCID03 (B): Biên dưới độ dài email và mật khẩu tối thiểu hợp lệ")
    void login_UTCID03_minLengthEmailAndPassword() throws Exception {
        seedUser("Sinh Viên Biên Dưới", "a@b.co", "1",
                Role.STUDENT, "0901111111", "21000003", true);

        UtcCaseRecord rec = baseLoginRecord("UTCID03", "B");
        rec.precondition = "Tài khoản có email ngắn tối thiểu \"a@b.co\" và mật khẩu 1 ký tự \"1\" tồn tại, status=true.";
        rec.inputs.put("email", "\"a@b.co\"");
        rec.inputs.put("password", "\"1\"");
        rec.inputs.put("accountStatus", "true");
        rec.expectedReturn = "Success (HTTP 200), cấp phát JWT accessToken thành công";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đăng nhập thành công với email và mật khẩu biên dưới tối thiểu";

        LoginRequest req = new LoginRequest("a@b.co", "1");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && !c.jsonBody.path("accessToken").asText().isBlank(),
                "DEF-LOGIN-03");
    }

    @Test
    @Order(4)
    @DisplayName("1. Đăng nhập - UTCID04 (B): Biên trên mật khẩu chuẩn BCrypt 72 ký tự và email dài hợp lệ")
    void login_UTCID04_maxBcrypt72CharsPasswordAndLongEmail() throws Exception {
        String longEmail = "user_" + "a".repeat(50) + "@iuh.edu.vn";
        String maxBcryptPass = "P".repeat(72);
        seedUser("Giảng Viên Biên Trên", longEmail, maxBcryptPass,
                Role.LECTURER, "0902222222", null, true);

        UtcCaseRecord rec = baseLoginRecord("UTCID04", "B");
        rec.precondition = "Tài khoản có email dài hợp lệ (66 ký tự) và mật khẩu biên trên chuẩn BCrypt 72 ký tự tồn tại, status=true.";
        rec.inputs.put("email", "\"user_\" + \"a\".repeat(50) + \"@iuh.edu.vn\"");
        rec.inputs.put("password", "\"P\".repeat(72) (72 ký tự)");
        rec.inputs.put("accountStatus", "true");
        rec.expectedReturn = "Success (HTTP 200), cấp phát JWT accessToken thành công";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đăng nhập thành công với mật khẩu biên trên 72 ký tự BCrypt";

        LoginRequest req = new LoginRequest(longEmail, maxBcryptPass);
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "LECTURER".equals(c.jsonBody.path("role").asText())
                        && !c.jsonBody.path("accessToken").asText().isBlank(),
                "DEF-LOGIN-04");
    }

    @Test
    @Order(5)
    @DisplayName("1. Đăng nhập - UTCID05 (A): Email để trống rỗng")
    void login_UTCID05_blankEmail() throws Exception {
        UtcCaseRecord rec = baseLoginRecord("UTCID05", "A");
        rec.precondition = "Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login.";
        rec.inputs.put("email", "\"\" (rỗng)");
        rec.inputs.put("password", "\"Pass@123\"");
        rec.inputs.put("accountStatus", "N/A");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (email: Email is required)";

        LoginRequest req = new LoginRequest("", "Pass@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Email is required"),
                "DEF-LOGIN-05");
    }

    @Test
    @Order(6)
    @DisplayName("1. Đăng nhập - UTCID06 (A): Email sai định dạng (thiếu ký tự @)")
    void login_UTCID06_invalidEmailFormat() throws Exception {
        UtcCaseRecord rec = baseLoginRecord("UTCID06", "A");
        rec.precondition = "Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login.";
        rec.inputs.put("email", "\"sinhvien.iuh.edu.vn\"");
        rec.inputs.put("password", "\"Pass@123\"");
        rec.inputs.put("accountStatus", "N/A");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (email: Invalid email format)";

        LoginRequest req = new LoginRequest("sinhvien.iuh.edu.vn", "Pass@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Invalid email format"),
                "DEF-LOGIN-06");
    }

    @Test
    @Order(7)
    @DisplayName("1. Đăng nhập - UTCID07 (A): Mật khẩu để trống rỗng")
    void login_UTCID07_blankPassword() throws Exception {
        UtcCaseRecord rec = baseLoginRecord("UTCID07", "A");
        rec.precondition = "Hệ thống sẵn sàng tiếp nhận yêu cầu POST /api/auth/login.";
        rec.inputs.put("email", "\"sv01@student.iuh.edu.vn\"");
        rec.inputs.put("password", "\"\" (rỗng)");
        rec.inputs.put("accountStatus", "N/A");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (password: Password is required)";

        LoginRequest req = new LoginRequest("sv01@student.iuh.edu.vn", "");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Password is required"),
                "DEF-LOGIN-07");
    }

    @Test
    @Order(8)
    @DisplayName("1. Đăng nhập - UTCID08 (A): Email không tồn tại trong hệ thống")
    void login_UTCID08_nonExistentEmail() throws Exception {
        UtcCaseRecord rec = baseLoginRecord("UTCID08", "A");
        rec.precondition = "Email \"notfound@iuh.edu.vn\" chưa được đăng ký trong cơ sở dữ liệu.";
        rec.inputs.put("email", "\"notfound@iuh.edu.vn\"");
        rec.inputs.put("password", "\"Pass@123\"");
        rec.inputs.put("accountStatus", "Không tồn tại");
        rec.expectedReturn = "Fail (HTTP 401)";
        rec.expectedException = "BadCredentialsException";
        rec.expectedLogMessage = "Invalid email or password";

        LoginRequest req = new LoginRequest("notfound@iuh.edu.vn", "Pass@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 401
                        && "BadCredentialsException".equals(c.actualException)
                        && c.actualLogMessage.contains("Invalid email or password"),
                "DEF-LOGIN-08");
    }

    @Test
    @Order(9)
    @DisplayName("1. Đăng nhập - UTCID09 (A): Đăng nhập sai mật khẩu")
    void login_UTCID09_wrongPassword() throws Exception {
        seedUser("Nguyễn Văn A", "sv01@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0901234567", "21000001", true);

        UtcCaseRecord rec = baseLoginRecord("UTCID09", "A");
        rec.precondition = "Tài khoản \"sv01@student.iuh.edu.vn\" tồn tại với mật khẩu đúng là \"Pass@123\", status=true.";
        rec.inputs.put("email", "\"sv01@student.iuh.edu.vn\"");
        rec.inputs.put("password", "\"WrongPass\"");
        rec.inputs.put("accountStatus", "true");
        rec.expectedReturn = "Fail (HTTP 401)";
        rec.expectedException = "BadCredentialsException";
        rec.expectedLogMessage = "Invalid email or password";

        LoginRequest req = new LoginRequest("sv01@student.iuh.edu.vn", "WrongPass");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 401
                        && "BadCredentialsException".equals(c.actualException)
                        && c.actualLogMessage.contains("Invalid email or password"),
                "DEF-LOGIN-09");
    }

    @Test
    @Order(10)
    @DisplayName("1. Đăng nhập - UTCID10 (A): Tài khoản bị vô hiệu hóa (status=false) đăng nhập đúng mật khẩu")
    void login_UTCID10_disabledAccount() throws Exception {
        seedUser("Sinh Viên Bị Khóa", "locked@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0903333333", "21000010", false);

        UtcCaseRecord rec = baseLoginRecord("UTCID10", "A");
        rec.precondition = "Tài khoản \"locked@student.iuh.edu.vn\" tồn tại với mật khẩu \"Pass@123\" nhưng đã bị khóa (status=false).";
        rec.inputs.put("email", "\"locked@student.iuh.edu.vn\"");
        rec.inputs.put("password", "\"Pass@123\"");
        rec.inputs.put("accountStatus", "false (Đã vô hiệu hóa)");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "DisabledException";
        rec.expectedLogMessage = "Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin";

        LoginRequest req = new LoginRequest("locked@student.iuh.edu.vn", "Pass@123");
        CapturedExecution cap = executeMvc(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 403
                        && "DisabledException".equals(c.actualException)
                        && c.actualLogMessage.contains("Tài khoản đã bị vô hiệu hoá"),
                "DEF-LOGIN-10");
    }

    // =========================================================================
    // 2. CHỨC NĂNG TẠO MÃ QR (UTCID01 .. UTCID11)
    // =========================================================================

    @Test
    @Order(11)
    @DisplayName("2. Tạo mã QR - UTCID01 (N): Giảng viên phụ trách mở phiên không GPS trong giờ học Tiết 1-3")
    void createQr_UTCID01_normalWithoutGps() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(7, 0));

        UtcCaseRecord rec = baseCreateQrRecord("UTCID01", "N");
        rec.precondition = "Lớp học phần đang hoạt động, có lịch Buổi 1 (Tiết 1-3: 06:30-09:00 hôm nay), chưa có phiên QR.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS (latitude=null, longitude=null, maxRadiusMeters=null)");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 07:00 (trong giờ Tiết 1-3)");
        rec.expectedReturn = "Success (HTTP 200), status=\"ACTIVE\", qrToken khác rỗng";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo phiên QR thành công (status=ACTIVE)";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "ACTIVE".equals(c.jsonBody.path("status").asText())
                        && !c.jsonBody.path("qrToken").asText().isBlank()
                        && !c.jsonBody.path("geofencingEnabled").asBoolean(),
                "DEF-QR-01");
    }

    @Test
    @Order(12)
    @DisplayName("2. Tạo mã QR - UTCID02 (N): Tạo phiên có GPS Geofencing và kết xuất ảnh PNG mã QR")
    void createQr_UTCID02_withGpsAndRenderPngImage() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(7, 0));

        UtcCaseRecord rec = baseCreateQrRecord("UTCID02", "N");
        rec.precondition = "Lớp học phần đang hoạt động trong khung giờ Tiết 1-3 (07:00); giảng viên phụ trách mở phiên bật GPS và tải ảnh QR.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "lat=10.8221, lon=106.6868, maxRadiusMeters=80.0");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 07:00 -> gọi tiếp GET /api/sessions/{id}/qrcode");
        rec.expectedReturn = "Success (HTTP 200), trả về mảng byte ảnh PNG mã QR hợp lệ (PNG_BYTES)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Sinh ảnh QR PNG thành công (PNG_BYTES[length > 0])";

        CreateSessionRequest req = new CreateSessionRequest(
                f.course.getId().toString(), 15, 10.8221, 106.6868, 80.0);
        CapturedExecution createCap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        String sessionId = (createCap.jsonBody != null) ? createCap.jsonBody.path("id").asText() : "";
        CapturedExecution qrCap = executeMvc(get("/api/sessions/" + sessionId + "/qrcode")
                .header("Authorization", bearer(f.lecturer)));

        recordAndVerify(RECORDS, rec, qrCap, c ->
                createCap.httpStatus == 200
                        && createCap.jsonBody != null
                        && createCap.jsonBody.path("geofencingEnabled").asBoolean()
                        && Double.compare(createCap.jsonBody.path("maxRadiusMeters").asDouble(), 80.0) == 0
                        && c.httpStatus == 200
                        && c.responseBody != null
                        && c.responseBody.startsWith("PNG_BYTES[length="),
                "DEF-QR-02");
    }

    @Test
    @Order(13)
    @DisplayName("2. Tạo mã QR - UTCID03 (B): Thời lượng biên tối thiểu hợp lệ durationMinutes=1")
    void createQr_UTCID03_minValidDuration1Minute() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(7, 0));
        Instant expectedExpiry = courseLessonService.nowInstant().plus(1, ChronoUnit.MINUTES);

        UtcCaseRecord rec = baseCreateQrRecord("UTCID03", "B");
        rec.precondition = "Lớp học phần đang diễn ra Tiết 1-3 lúc 07:00, chưa tạo mã QR cho buổi học.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "1 (biên tối thiểu dương)");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 07:00");
        rec.expectedReturn = "Success (HTTP 200), status=\"ACTIVE\", hiệu lực đúng 1 phút";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo phiên QR thành công (status=ACTIVE)";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 1);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "ACTIVE".equals(c.jsonBody.path("status").asText())
                        && expectedExpiry.equals(Instant.parse(c.jsonBody.path("qrExpiresAt").asText())),
                "DEF-QR-03");
    }

    @Test
    @Order(14)
    @DisplayName("2. Tạo mã QR - UTCID04 (B): Thời lượng vượt giờ kết thúc buổi học tự động cắt về 09:00")
    void createQr_UTCID04_durationCappedAtLessonEnd() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(8, 20));
        Instant lessonEndAt9 = ZonedDateTime.of(lessonDate, LocalTime.of(9, 0), CourseLessonService.VN_ZONE).toInstant();

        UtcCaseRecord rec = baseCreateQrRecord("UTCID04", "B");
        rec.precondition = "Buổi học Tiết 1-3 kết thúc lúc 09:00; đồng hồ hệ thống đang ở 08:20 (còn 40 phút là hết tiết).";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "240 (vượt quá giờ kết thúc tiết 3)");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 08:20");
        rec.expectedReturn = "Success (HTTP 200), status=\"ACTIVE\", qrExpiresAt tự động cắt bằng 09:00";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo phiên QR thành công và giới hạn thời gian hết hạn đúng thời điểm kết thúc tiết 3 (09:00)";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 240);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "ACTIVE".equals(c.jsonBody.path("status").asText())
                        && lessonEndAt9.equals(Instant.parse(c.jsonBody.path("qrExpiresAt").asText())),
                "DEF-QR-04");
    }

    @Test
    @Order(15)
    @DisplayName("2. Tạo mã QR - UTCID05 (A): Mã lớp học phần classGroupId rỗng")
    void createQr_UTCID05_blankClassGroupId() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();

        UtcCaseRecord rec = baseCreateQrRecord("UTCID05", "A");
        rec.precondition = "Giảng viên đã xác thực JWT hợp lệ gọi API tạo phiên điểm danh.";
        rec.inputs.put("classGroupId", "\"\" (rỗng)");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (classGroupId: Class group ID is required)";

        CreateSessionRequest req = new CreateSessionRequest("", 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Class group ID is required"),
                "DEF-QR-05");
    }

    @Test
    @Order(16)
    @DisplayName("2. Tạo mã QR - UTCID06 (A): Thời lượng biên không hợp lệ durationMinutes=0")
    void createQr_UTCID06_zeroDurationInvalid() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();

        UtcCaseRecord rec = baseCreateQrRecord("UTCID06", "A");
        rec.precondition = "Giảng viên phụ trách lớp gọi API tạo phiên với thời lượng bằng 0.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "0 (không dương)");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (durationMinutes: Duration must be positive)";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 0);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("Duration must be positive"),
                "DEF-QR-06");
    }

    @Test
    @Order(17)
    @DisplayName("2. Tạo mã QR - UTCID07 (A): Lớp học phần không tồn tại (classGroupId=999999)")
    void createQr_UTCID07_courseNotFound() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();

        UtcCaseRecord rec = baseCreateQrRecord("UTCID07", "A");
        rec.precondition = "Không tồn tại lớp học phần có ID = 999999 trong cơ sở dữ liệu.";
        rec.inputs.put("classGroupId", "\"999999\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "Course not found: 999999";

        CreateSessionRequest req = new CreateSessionRequest("999999", 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 404
                        && "ResourceNotFoundException".equals(c.actualException)
                        && c.actualLogMessage.contains("Course not found"),
                "DEF-QR-07");
    }

    @Test
    @Order(18)
    @DisplayName("2. Tạo mã QR - UTCID08 (A): Giảng viên khác không phụ trách lớp tạo mã QR (chống IDOR)")
    void createQr_UTCID08_otherLecturerAccessDenied() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User otherLecturer = seedUser("TS. Giảng Viên Khác", "gv.khac@iuh.edu.vn", "Pass@123",
                Role.LECTURER, "0988777666", null, true);

        UtcCaseRecord rec = baseCreateQrRecord("UTCID08", "A");
        rec.precondition = "Lớp học phần do giảng viên gv.cntt@iuh.edu.vn phụ trách; giảng viên gv.khac@iuh.edu.vn gọi tạo QR.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER khác không phụ trách lớp, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "AccessDeniedException";
        rec.expectedLogMessage = "Bạn không phải giảng viên phụ trách lớp học phần này!";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(otherLecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 403
                        && "AccessDeniedException".equals(c.actualException)
                        && c.actualLogMessage.contains("Bạn không phải giảng viên phụ trách"),
                "DEF-QR-08");
    }

    @Test
    @Order(19)
    @DisplayName("2. Tạo mã QR - UTCID09 (A): Giảng viên tạo mã QR ngoài khung giờ tiết học (22:00 tối)")
    void createQr_UTCID09_outsideLessonHours() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(22, 0));

        UtcCaseRecord rec = baseCreateQrRecord("UTCID09", "A");
        rec.precondition = "Lớp học phần chỉ có lịch học ca sáng Tiết 1-3 (06:30-09:00); đồng hồ hiện tại là 22:00 tối.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 22:00 (ngoài giờ học)");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalStateException";
        rec.expectedLogMessage = "Chỉ được phép tạo mã QR trong thời gian tiết học của lớp này!";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalStateException".equals(c.actualException)
                        && c.actualLogMessage.contains("Chỉ được phép tạo mã QR trong thời gian tiết học"),
                "DEF-QR-09");
    }

    @Test
    @Order(20)
    @DisplayName("2. Tạo mã QR - UTCID10 (A): Giảng viên tạo mã QR lần thứ 2 cho cùng một buổi học")
    void createQr_UTCID10_duplicateSessionInSameLesson() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        fixClockAt(lessonDate, LocalTime.of(7, 0));
        sessionService.createSession(new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());

        UtcCaseRecord rec = baseCreateQrRecord("UTCID10", "A");
        rec.precondition = "Buổi học thứ 1 của lớp học phần đã được giảng viên tạo 1 phiên điểm danh QR trước đó.";
        rec.inputs.put("classGroupId", "\"" + f.course.getId() + "\"");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp tạo lần 2 trong cùng Buổi 1, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalStateException";
        rec.expectedLogMessage = "Buổi học thứ 1 đã được tạo mã QR. Mỗi buổi học chỉ được tạo 1 mã duy nhất!";

        CreateSessionRequest req = new CreateSessionRequest(f.course.getId().toString(), 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(f.lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalStateException".equals(c.actualException)
                        && c.actualLogMessage.contains("Mỗi buổi học chỉ được tạo 1 mã duy nhất"),
                "DEF-QR-10");
    }

    @Test
    @Order(21)
    @DisplayName("2. Tạo mã QR - UTCID11 (A): Tạo mã QR cho lớp thuộc học kỳ đã kết thúc")
    void createQr_UTCID11_endedSemesterCourse() throws Exception {
        Department dept = seedDepartment("CNTT", "Công nghệ Thông tin");
        Subject subject = seedSubject("INT2000", "Cấu trúc dữ liệu", dept, 3);
        Semester endedSemester = seedSemester("HK1 2024-2025", lessonDate.minusMonths(10), lessonDate.minusMonths(4));
        User lecturer = seedUser("TS. Nguyễn Văn Giảng", "gv.ended@iuh.edu.vn", "Pass@123",
                Role.LECTURER, "0912345678", null, true);
        Course endedCourse = courseRepository.saveAndFlush(
                new Course(subject, "DHKTPM16A - Lớp Cũ", "LHP2000", endedSemester, lecturer, 15));

        UtcCaseRecord rec = baseCreateQrRecord("UTCID11", "A");
        rec.precondition = "Lớp học phần thuộc học kỳ HK1 2024-2025 có ngày kết thúc (endDate) đã qua trong quá khứ.";
        rec.inputs.put("classGroupId", "\"" + endedCourse.getId() + "\" (học kỳ đã kết thúc)");
        rec.inputs.put("durationMinutes", "15");
        rec.inputs.put("gpsConfig", "Không bật GPS");
        rec.inputs.put("callerRoleAndTime", "LECTURER phụ trách lớp, lúc 07:00");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Học phần này đã kết thúc (hết hạn học kỳ), không thể tạo thêm phiên điểm danh!";

        CreateSessionRequest req = new CreateSessionRequest(endedCourse.getId().toString(), 15);
        CapturedExecution cap = executeMvc(post("/api/sessions")
                .header("Authorization", bearer(lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Học phần này đã kết thúc"),
                "DEF-QR-11");
    }

    // =========================================================================
    // 3. CHỨC NĂNG QUÉT MÃ QR (UTCID01 .. UTCID13)
    // =========================================================================

    @Test
    @Order(22)
    @DisplayName("3. Quét mã QR - UTCID01 (N): Sinh viên trong lớp quét qrToken hợp lệ của phiên ACTIVE")
    void scanQr_UTCID01_validQrTokenActiveSession() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Trần Văn Sinh", "sv.scan01@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000001", "21010001", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID01", "N");
        rec.precondition = "Phiên điểm danh đang ở trạng thái ACTIVE, không bật GPS; sinh viên đã đăng ký lớp học phần.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\" (ACTIVE)");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-01\"");
        rec.expectedReturn = "Success (HTTP 200), verificationStatus=\"VERIFIED\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Điểm danh thành công";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-01");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "VERIFIED".equals(c.jsonBody.path("verificationStatus").asText())
                        && "DEV-01".equals(c.jsonBody.path("deviceId").asText()),
                "DEF-SCAN-01");
    }

    @Test
    @Order(23)
    @DisplayName("3. Quét mã QR - UTCID02 (N): Sinh viên điểm danh bằng mã dự phòng PIN_6_chữ_số")
    void scanQr_UTCID02_validBackupPinCode() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Lê Thị Hoa", "sv.scan02@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000002", "21010002", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());
        String pinToken = "PIN_" + SessionService.generatePinFromToken(session.getQrToken());

        UtcCaseRecord rec = baseScanQrRecord("UTCID02", "N");
        rec.precondition = "Phiên điểm danh đang ACTIVE; mã PIN 6 số sinh từ qrToken hiện hành; sinh viên thuộc danh sách lớp.";
        rec.inputs.put("qrToken", "\"" + pinToken + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-PIN-02\"");
        rec.expectedReturn = "Success (HTTP 200), verificationStatus=\"VERIFIED\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Điểm danh thành công";

        AttendanceRequest req = new AttendanceRequest(pinToken, null, null, "DEV-PIN-02");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "VERIFIED".equals(c.jsonBody.path("verificationStatus").asText()),
                "DEF-SCAN-02");
    }

    @Test
    @Order(24)
    @DisplayName("3. Quét mã QR - UTCID03 (N): Sinh viên quét mã trên phiên mở lại đi trễ (REOPENED -> LATE)")
    void scanQr_UTCID03_reopenedSessionRecordsLate() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Phạm Văn Trễ", "sv.scan03@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000003", "21010003", true);
        enrollStudent(f.course, student);

        fixClockAt(lessonDate, LocalTime.of(7, 0));
        SessionResponse initial = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 10), f.lecturer.getId().toString());

        fixClockAt(lessonDate, LocalTime.of(7, 15));
        SessionResponse reopened = sessionService.reopenSession(
                initial.getId(), 15, f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID03", "N");
        rec.precondition = "Phiên điểm danh ban đầu đã hết hạn và được giảng viên gia hạn mở lại (status=REOPENED); sinh viên thuộc lớp.";
        rec.inputs.put("qrToken", "\"" + reopened.getQrToken() + "\" (REOPENED)");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-LATE-03\"");
        rec.expectedReturn = "Success (HTTP 200), verificationStatus=\"LATE\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Điểm danh thành công (Ghi nhận đi học muộn)";

        AttendanceRequest req = new AttendanceRequest(reopened.getQrToken(), null, null, "DEV-LATE-03");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "LATE".equals(c.jsonBody.path("verificationStatus").asText()),
                "DEF-SCAN-03");
    }

    @Test
    @Order(25)
    @DisplayName("3. Quét mã QR - UTCID04 (B): Phiên bật Geofencing, sinh viên đứng đúng tâm (khoảng cách 0m)")
    void scanQr_UTCID04_geofencingExactCenterZeroMeters() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Ngô Minh Tâm", "sv.scan04@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000004", "21010004", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15, 10.8221, 106.6868, 100.0),
                f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID04", "B");
        rec.precondition = "Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "lat=10.8221, lon=106.6868 (khoảng cách 0m <= 100m)");
        rec.inputs.put("deviceId", "\"DEV-GEO-04\"");
        rec.expectedReturn = "Success (HTTP 200), verificationStatus=\"VERIFIED\", distanceMeters=0.0";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Điểm danh thành công";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), 10.8221, 106.6868, "DEV-GEO-04");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "VERIFIED".equals(c.jsonBody.path("verificationStatus").asText())
                        && Double.compare(c.jsonBody.path("distanceMeters").asDouble(), 0.0) == 0,
                "DEF-SCAN-04");
    }

    @Test
    @Order(26)
    @DisplayName("3. Quét mã QR - UTCID05 (B): Phiên bật Geofencing, sinh viên đứng sát biên trong bán kính (~94.5m <= 100m)")
    void scanQr_UTCID05_geofencingJustInsideBoundary() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Võ Thị Biên Trong", "sv.scan05@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000005", "21010005", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15, 10.8221, 106.6868, 100.0),
                f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID05", "B");
        rec.precondition = "Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "lat=10.82295, lon=106.6868 (khoảng cách ~94.5m <= 100m)");
        rec.inputs.put("deviceId", "\"DEV-GEO-05\"");
        rec.expectedReturn = "Success (HTTP 200), verificationStatus=\"VERIFIED\"";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Điểm danh thành công";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), 10.82295, 106.6868, "DEV-GEO-05");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 200
                        && c.jsonBody != null
                        && "VERIFIED".equals(c.jsonBody.path("verificationStatus").asText())
                        && c.jsonBody.path("distanceMeters").asDouble() <= 100.0,
                "DEF-SCAN-05");
    }

    @Test
    @Order(27)
    @DisplayName("3. Quét mã QR - UTCID06 (B): Phiên bật Geofencing, sinh viên đứng ngay ngoài biên bán kính (~105.6m > 100m)")
    void scanQr_UTCID06_geofencingJustOutsideBoundary() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Đặng Văn Biên Ngoài", "sv.scan06@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000006", "21010006", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15, 10.8221, 106.6868, 100.0),
                f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID06", "B");
        rec.precondition = "Phiên ACTIVE bật Geofencing tâm (10.8221, 106.6868), bán kính 100m; sinh viên đã đăng ký lớp.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "lat=10.82305, lon=106.6868 (khoảng cách ~105.6m > 100m)");
        rec.inputs.put("deviceId", "\"DEV-GEO-06\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Bạn đang ở ngoài khu vực phòng học (khoảng cách: 106m, bán kính cho phép: 100m)";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), 10.82305, 106.6868, "DEV-GEO-06");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("ngoài khu vực phòng học"),
                "DEF-SCAN-06");
    }

    @Test
    @Order(28)
    @DisplayName("3. Quét mã QR - UTCID07 (A): Chuỗi qrToken để trống rỗng")
    void scanQr_UTCID07_blankQrToken() throws Exception {
        User student = seedUser("Hoàng Văn A", "sv.scan07@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000007", "21010007", true);

        UtcCaseRecord rec = baseScanQrRecord("UTCID07", "A");
        rec.precondition = "Sinh viên đã đăng nhập gọi POST /api/attendance với qrToken rỗng.";
        rec.inputs.put("qrToken", "\"\" (rỗng)");
        rec.inputs.put("studentEnrollment", "N/A");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-07\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "MethodArgumentNotValidException";
        rec.expectedLogMessage = "Validation failed (qrToken: QR token is required)";

        AttendanceRequest req = new AttendanceRequest("", null, null, "DEV-07");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "MethodArgumentNotValidException".equals(c.actualException)
                        && c.actualLogMessage.contains("QR token is required"),
                "DEF-SCAN-07");
    }

    @Test
    @Order(29)
    @DisplayName("3. Quét mã QR - UTCID08 (A): Mã qrToken không tồn tại trong hệ thống")
    void scanQr_UTCID08_invalidNonExistentQrToken() throws Exception {
        User student = seedUser("Hoàng Văn B", "sv.scan08@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000008", "21010008", true);

        UtcCaseRecord rec = baseScanQrRecord("UTCID08", "A");
        rec.precondition = "Không tồn tại phiên điểm danh nào mang mã \"invalid-uuid-token\" trong cơ sở dữ liệu.";
        rec.inputs.put("qrToken", "\"invalid-uuid-token\"");
        rec.inputs.put("studentEnrollment", "N/A");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-08\"");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "Mã QR hoặc PIN không hợp lệ";

        AttendanceRequest req = new AttendanceRequest("invalid-uuid-token", null, null, "DEV-08");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 404
                        && "ResourceNotFoundException".equals(c.actualException)
                        && c.actualLogMessage.contains("Mã QR hoặc PIN không hợp lệ"),
                "DEF-SCAN-08");
    }

    @Test
    @Order(30)
    @DisplayName("3. Quét mã QR - UTCID09 (A): Mã QR đã quá thời gian hiệu lực (qrExpiresAt < nowInstant)")
    void scanQr_UTCID09_expiredQrToken() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Hoàng Văn C", "sv.scan09@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000009", "21010009", true);
        enrollStudent(f.course, student);

        fixClockAt(lessonDate, LocalTime.of(7, 0));
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 10), f.lecturer.getId().toString());

        fixClockAt(lessonDate, LocalTime.of(7, 15));

        UtcCaseRecord rec = baseScanQrRecord("UTCID09", "A");
        rec.precondition = "Phiên điểm danh mở lúc 07:00 với thời lượng 10 phút (hết hạn lúc 07:10); sinh viên quét mã lúc 07:15.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\" (đã quá hạn lúc 07:10)");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-09\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "SessionExpiredException";
        rec.expectedLogMessage = "Mã QR điểm danh đã hết hạn";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-09");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "SessionExpiredException".equals(c.actualException)
                        && (c.actualLogMessage.contains("hết hạn") || c.actualLogMessage.contains("kết thúc")),
                "DEF-SCAN-09");
    }

    @Test
    @Order(31)
    @DisplayName("3. Quét mã QR - UTCID10 (A): Sinh viên không thuộc danh sách đăng ký lớp học phần quét mã")
    void scanQr_UTCID10_studentNotEnrolledInCourse() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User outsider = seedUser("Sinh Viên Ngoài Lớp", "sv.outsider@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000010", "21010010", true);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID10", "A");
        rec.precondition = "Phiên điểm danh đang ACTIVE; tài khoản sinh viên sv.outsider@student.iuh.edu.vn không đăng ký học phần này.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Chưa đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-10\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Bạn không thuộc lớp học này, không thể điểm danh";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-10");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(outsider))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Bạn không thuộc lớp học này"),
                "DEF-SCAN-10");
    }

    @Test
    @Order(32)
    @DisplayName("3. Quét mã QR - UTCID11 (A): Phiên bật Geofencing nhưng thiết bị sinh viên không gửi tọa độ GPS")
    void scanQr_UTCID11_geofencingEnabledButMissingGps() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Sinh Viên Tắt GPS", "sv.nogps@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000011", "21010011", true);
        enrollStudent(f.course, student);
        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15, 10.8221, 106.6868, 100.0),
                f.lecturer.getId().toString());

        UtcCaseRecord rec = baseScanQrRecord("UTCID11", "A");
        rec.precondition = "Phiên điểm danh đang ACTIVE và có bật Geofencing (bán kính 100m); sinh viên thuộc lớp nhưng tắt GPS.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null (thiếu GPS)");
        rec.inputs.put("deviceId", "\"DEV-11\"");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Phiên điểm danh này yêu cầu bật GPS. Vui lòng bật định vị trên thiết bị để điểm danh.";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-11");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("yêu cầu bật GPS"),
                "DEF-SCAN-11");
    }

    @Test
    @Order(33)
    @DisplayName("3. Quét mã QR - UTCID12 (A): Sinh viên thứ 2 dùng chung Device ID để điểm danh hộ trong cùng phiên")
    void scanQr_UTCID12_sharedDeviceIdAntiProxyAttendance() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student1 = seedUser("Sinh Viên Một", "sv.one@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000012", "21010012", true);
        User student2 = seedUser("Sinh Viên Hai", "sv.two@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000013", "21010013", true);
        enrollStudent(f.course, student1);
        enrollStudent(f.course, student2);

        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());
        attendanceService.recordAttendance(session.getQrToken(), student1.getId().toString(), null, null, "DEV-SHARED");

        UtcCaseRecord rec = baseScanQrRecord("UTCID12", "A");
        rec.precondition = "Sinh viên 1 (MSSV 21010012) đã điểm danh thành công trên thiết bị \"DEV-SHARED\"; Sinh viên 2 dùng lại cùng thiết bị này.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Sinh viên 2 đã đăng ký lớp học phần");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-SHARED\" (trùng thiết bị với Sinh viên 1)");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Thiết bị này đã được sử dụng để điểm danh cho sinh viên khác";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-SHARED");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student2))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage.contains("Thiết bị này đã được sử dụng"),
                "DEF-SCAN-12");
    }

    @Test
    @Order(34)
    @DisplayName("3. Quét mã QR - UTCID13 (A): Sinh viên đã điểm danh thành công quét lại lần 2 trong cùng phiên")
    void scanQr_UTCID13_duplicateAttendanceSameStudent() throws Exception {
        CourseFixture f = seedActiveCourseWithMorningLesson();
        User student = seedUser("Sinh Viên Quét Lại", "sv.dup@student.iuh.edu.vn", "Pass@123",
                Role.STUDENT, "0905000014", "21010014", true);
        enrollStudent(f.course, student);

        SessionResponse session = sessionService.createSession(
                new CreateSessionRequest(f.course.getId().toString(), 15), f.lecturer.getId().toString());
        attendanceService.recordAttendance(session.getQrToken(), student.getId().toString(), null, null, "DEV-DUP-13");

        UtcCaseRecord rec = baseScanQrRecord("UTCID13", "A");
        rec.precondition = "Sinh viên đã điểm danh thành công trong phiên hiện tại, tiếp tục gửi yêu cầu điểm danh lần 2.";
        rec.inputs.put("qrToken", "\"" + session.getQrToken() + "\"");
        rec.inputs.put("studentEnrollment", "Đã đăng ký lớp học phần và đã điểm danh lần 1");
        rec.inputs.put("gpsCoordinates", "latitude=null, longitude=null");
        rec.inputs.put("deviceId", "\"DEV-DUP-13\"");
        rec.expectedReturn = "Fail (HTTP 409)";
        rec.expectedException = "DuplicateAttendanceException";
        rec.expectedLogMessage = "Attendance already recorded for this session";

        AttendanceRequest req = new AttendanceRequest(session.getQrToken(), null, null, "DEV-DUP-13");
        CapturedExecution cap = executeMvc(post("/api/attendance")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(req)));

        recordAndVerify(RECORDS, rec, cap, c ->
                c.httpStatus == 409
                        && "DuplicateAttendanceException".equals(c.actualException)
                        && c.actualLogMessage.contains("Attendance already recorded"),
                "DEF-SCAN-13");
    }
}
