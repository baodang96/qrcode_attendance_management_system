package com.example.attendance.utc;

import com.example.attendance.dto.StudentImportDto;
import com.example.attendance.entity.*;
import com.example.attendance.service.CourseLessonService;
import org.junit.jupiter.api.*;
import org.springframework.http.MediaType;

import java.time.LocalDate;
import java.util.*;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Bộ kiểm thử tự động nhóm 2 (Chức năng 4, 5, 6 - Tổng cộng 30 Unit Test Cases):
 * - 4. Tạo lớp học phần mới (UserController.createClassGroup / UserService.createCourseSection)
 * - 5. Nhập danh sách sinh viên (UserController.addStudentsToClassGroup / UserService.importStudentsToClass)
 * - 6. Chỉnh sửa hồ sơ người dùng (UserController.updateCurrentUser / UserService.updateUserProfile)
 */
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class UtcGroup2CourseImportProfileTest extends UtcBaseIntegrationTest {

    private static final List<UtcCaseRecord> RECORDS = Collections.synchronizedList(new ArrayList<>());

    @AfterAll
    static void exportJson() {
        writeRecordsToFile("group2.json", RECORDS);
    }

    private UtcCaseRecord newCourseRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "4. Tạo lớp học phần mới";
        rec.functionCode = "UserController.createClassGroup / UserService.createCourseSection";
        rec.functionName = "Tạo lớp học phần mới";
        rec.linesOfCode = 145;
        rec.testRequirement = "Kiểm tra quản trị viên khởi tạo lớp học phần gắn với môn học, học kỳ, giảng viên, kiểm tra trùng tên lớp trong cùng kỳ/môn và khởi tạo lịch buổi học.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newImportRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "5. Nhập danh sách sinh viên";
        rec.functionCode = "UserController.addStudentsToClassGroup / UserService.importStudentsToClass";
        rec.functionName = "Nhập danh sách sinh viên vào lớp học phần";
        rec.linesOfCode = 107;
        rec.testRequirement = "Kiểm tra nhập hàng loạt sinh viên vào lớp học phần từ danh sách DTO (Excel/CSV), tự tạo tài khoản mới với mật khẩu mặc định 1111, gán lớp danh nghĩa và ghi danh.";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private UtcCaseRecord newProfileRecord(String utcid, String type) {
        UtcCaseRecord rec = new UtcCaseRecord();
        rec.featureGroup = "6. Chỉnh sửa hồ sơ người dùng";
        rec.functionCode = "UserController.updateCurrentUser / UserService.updateUserProfile";
        rec.functionName = "Chỉnh sửa hồ sơ cá nhân";
        rec.linesOfCode = 62;
        rec.testRequirement = "Kiểm tra cập nhật thông tin hồ sơ cá nhân (Họ tên 2-100 ký tự, SĐT 10 chữ số, Giới tính, Ngày sinh chuẩn YYYY-MM-DD và phân quyền đổi lớp danh nghĩa).";
        rec.utcid = utcid;
        rec.type = type;
        return rec;
    }

    private Map<String, Object> lessonItem(LocalDate date, int startPeriod, int numPeriods) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("lessonDate", date.toString());
        m.put("startPeriod", startPeriod);
        m.put("numPeriods", numPeriods);
        return m;
    }

    // =========================================================================
    // 4. CHỨC NĂNG TẠO LỚP HỌC PHẦN MỚI (UTCID01 .. UTCID10)
    // =========================================================================

    @Test
    @Order(1)
    @DisplayName("4. Tạo lớp học phần mới - UTCID01 (N): Admin tạo lớp đầy đủ thông tin kèm lịch 3 buổi hợp lệ")
    void createCourse_UTCID01_normalFullPayloadWithLessons() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c01@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c01@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV001", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        List<Map<String, Object>> lessons = List.of(
                lessonItem(today.plusDays(1), 1, 3),
                lessonItem(today.plusDays(8), 1, 3),
                lessonItem(today.plusDays(15), 1, 3)
        );

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Nhóm 1");
        body.put("code", "CS201-01");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());
        body.put("totalSessions", 3);
        body.put("totalPeriods", 9);
        body.put("lessons", lessons);

        UtcCaseRecord rec = newCourseRecord("UTCID01", "N");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên GV001, môn học CS201 và học kỳ HK2-2026 đang hoạt động.";
        rec.inputs.put("name", "\"DHKTPM17A - Nhóm 1\" (code=\"CS201-01\")");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + " (CS201), semesterId=" + semester.getId() + " (HK2-2026)");
        rec.inputs.put("totalSessions / totalPeriods", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessons / callerRole", "3 buổi hợp lệ (mỗi buổi 3 tiết ca Sáng) / ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17A - Nhóm 1)";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "CS201-01".equals(c.jsonBody.path("code").asText())
                        && c.jsonBody.path("totalSessions").asInt() == 3
                        && c.jsonBody.path("totalPeriods").asInt() == 9
                        && courseLessonRepository.findByCourseIdOrderByLessonOrderAsc(c.jsonBody.path("id").asLong()).size() == 3,
                null);
    }

    @Test
    @Order(2)
    @DisplayName("4. Tạo lớp học phần mới - UTCID02 (N): Admin tạo lớp không truyền code, số buổi, số tiết, lịch buổi học")
    void createCourse_UTCID02_normalAutoGenerateCodeAndDefaultSessions() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c02@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c02@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV002", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17B - Nhóm 2");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());

        UtcCaseRecord rec = newCourseRecord("UTCID02", "N");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên phụ trách, môn học CS201 (chưa có lớp nào) và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"DHKTPM17B - Nhóm 2\" (code=null)");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + " (CS201), semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "null / null (mặc định 15 buổi / 45 tiết)");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo lớp học phần thành công (code=CS201-01, name=DHKTPM17B - Nhóm 2)";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "CS201-01".equals(c.jsonBody.path("code").asText())
                        && c.jsonBody.path("totalSessions").asInt() == 15
                        && c.jsonBody.path("totalPeriods").asInt() == 45,
                null);
    }

    @Test
    @Order(3)
    @DisplayName("4. Tạo lớp học phần mới - UTCID03 (B): Biên tối thiểu totalSessions=1, totalPeriods=1 kèm 1 buổi học 1 tiết")
    void createCourse_UTCID03_boundaryMinOneSessionOnePeriod() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c03@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c03@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV003", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Chuyên đề hội thảo", dept, 1);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Chuyên đề - Nhóm 1");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());
        body.put("totalSessions", 1);
        body.put("totalPeriods", 1);
        body.put("lessons", List.of(lessonItem(today.plusDays(3), 1, 1)));

        UtcCaseRecord rec = newCourseRecord("UTCID03", "B");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"Chuyên đề - Nhóm 1\"");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "totalSessions=1, totalPeriods=1 (biên tối thiểu)");
        rec.inputs.put("lessons / callerRole", "1 buổi học 1 tiết (startPeriod=1, numPeriods=1) / ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo lớp học phần thành công (code=CS201-01, name=Chuyên đề - Nhóm 1)";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("totalSessions").asInt() == 1
                        && c.jsonBody.path("totalPeriods").asInt() == 1,
                null);
    }

    @Test
    @Order(4)
    @DisplayName("4. Tạo lớp học phần mới - UTCID04 (B): Tên lớp học phần biên ngắn 2 ký tự (\"N1\")")
    void createCourse_UTCID04_boundaryShortNameTwoChars() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c04@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c04@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV004", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "N1");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());

        UtcCaseRecord rec = newCourseRecord("UTCID04", "B");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"N1\" (độ dài biên dưới 2 ký tự)");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "mặc định (15 / 45)");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Tạo lớp học phần thành công (code=CS201-01, name=N1)";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "N1".equals(c.jsonBody.path("name").asText()),
                null);
    }

    @Test
    @Order(5)
    @DisplayName("4. Tạo lớp học phần mới - UTCID05 (A): Tên lớp học phần để trống \"\"")
    void createCourse_UTCID05_abnormalEmptyName() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c05@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());

        UtcCaseRecord rec = newCourseRecord("UTCID05", "A");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, môn học CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"\" (chuỗi rỗng)");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "15 / 45");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Vui lòng nhập tên lớp học phần!";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage != null
                        && c.actualLogMessage.contains("Vui lòng nhập tên lớp học phần!"),
                null);
    }

    @Test
    @Order(6)
    @DisplayName("4. Tạo lớp học phần mới - UTCID06 (A): Tạo trùng tên lớp trong cùng học kỳ và môn học")
    void createCourse_UTCID06_abnormalDuplicateNameSameSemesterAndSubject() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c06@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c06@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV006", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Nhóm 1");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());

        UtcCaseRecord rec = newCourseRecord("UTCID06", "A");
        rec.precondition = "Trong CSDL đã tồn tại lớp học phần tên \"DHKTPM17A - Nhóm 1\" thuộc môn CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"DHKTPM17A - Nhóm 1\" (trùng tên)");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + " (CS201), semesterId=" + semester.getId() + " (HK2-2026)");
        rec.inputs.put("totalSessions / totalPeriods", "15 / 45");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau!";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage != null
                        && c.actualLogMessage.contains("Trong cùng học kỳ và môn học, tên lớp học phần không được trùng nhau!"),
                null);
    }

    @Test
    @Order(7)
    @DisplayName("4. Tạo lớp học phần mới - UTCID07 (A): Bảng subjects trống và truyền subjectId không tồn tại")
    void createCourse_UTCID07_abnormalSubjectNotFoundWhenEmptyTable() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c07@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        courseLessonRepository.deleteAll();
        courseRepository.deleteAll();
        subjectRepository.deleteAll();
        subjectRepository.flush();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Nhóm 1");
        body.put("subjectId", "99999");
        body.put("semesterId", semester.getId());

        UtcCaseRecord rec = newCourseRecord("UTCID07", "A");
        rec.precondition = "Đã đăng nhập quyền ADMIN; bảng subjects đang trống (subjectRepository.deleteAll()).";
        rec.inputs.put("name", "\"DHKTPM17A - Nhóm 1\"");
        rec.inputs.put("subjectId & semesterId", "subjectId=\"99999\" (không tồn tại), semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "15 / 45");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới!";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage != null
                        && c.actualLogMessage.contains("Vui lòng chọn môn học hợp lệ hoặc tạo môn học mới!"),
                null);
    }

    @Test
    @Order(8)
    @DisplayName("4. Tạo lớp học phần mới - UTCID08 (A): Tổng số buổi khai báo 3 nhưng danh sách lessons chỉ có 2 buổi")
    void createCourse_UTCID08_abnormalMismatchedLessonCount() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c08@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c08@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV008", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        List<Map<String, Object>> lessons = List.of(
                lessonItem(today.plusDays(2), 1, 3),
                lessonItem(today.plusDays(9), 1, 3)
        );

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Lệch buổi");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());
        body.put("totalSessions", 3);
        body.put("totalPeriods", 9);
        body.put("lessons", lessons);

        UtcCaseRecord rec = newCourseRecord("UTCID08", "A");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"DHKTPM17A - Lệch buổi\"");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "totalSessions=3, totalPeriods=9");
        rec.inputs.put("lessons / callerRole", "Danh sách lessons chỉ có 2 buổi (không khớp 3 buổi) / ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Số lượng buổi học trong file (2 buổi) không khớp với Tổng số buổi học của lớp (3 buổi)!";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400 && "IllegalArgumentException".equals(c.actualException),
                null);
    }

    @Test
    @Order(9)
    @DisplayName("4. Tạo lớp học phần mới - UTCID09 (A): Tài khoản LECTURER gọi POST /api/courses bị từ chối 403")
    void createCourse_UTCID09_abnormalForbiddenForLecturerRole() throws Exception {
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c09@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV009", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Nhóm GV Tạo");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());

        UtcCaseRecord rec = newCourseRecord("UTCID09", "A");
        rec.precondition = "Người dùng đăng nhập với vai trò LECTURER (không có quyền ROLE_ADMIN).";
        rec.inputs.put("name", "\"DHKTPM17A - Nhóm GV Tạo\"");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "15 / 45");
        rec.inputs.put("lessons / callerRole", "lessons=null / LECTURER");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "AccessDeniedException / AuthorizationDeniedException";
        rec.expectedLogMessage = "Access Denied";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    @Test
    @Order(10)
    @DisplayName("4. Tạo lớp học phần mới - UTCID10 (A): Admin truyền số buổi âm totalSessions=-5 (kiểm tra ràng buộc dữ liệu)")
    void createCourse_UTCID10_abnormalNegativeTotalSessions() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.c10@attendance.com", "admin123", Role.ADMIN, "0901000001", null, true);
        User lecturer = seedUser("TS. Nguyễn Giảng Viên", "lec.g2.c10@attendance.com", "lec123", Role.LECTURER, "0901000002", "GV010", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "DHKTPM17A - Số buổi âm");
        body.put("subjectId", subject.getId().toString());
        body.put("semesterId", semester.getId());
        body.put("lecturerId", lecturer.getId().toString());
        body.put("totalSessions", -5);

        UtcCaseRecord rec = newCourseRecord("UTCID10", "A");
        rec.precondition = "Đã khởi tạo tài khoản ADMIN, giảng viên, môn học CS201 và học kỳ HK2-2026.";
        rec.inputs.put("name", "\"DHKTPM17A - Số buổi âm\"");
        rec.inputs.put("subjectId & semesterId", "subjectId=" + subject.getId() + ", semesterId=" + semester.getId());
        rec.inputs.put("totalSessions / totalPeriods", "totalSessions=-5 (số âm không hợp lệ)");
        rec.inputs.put("lessons / callerRole", "lessons=null / ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Tổng số buổi học phải lớn hơn 0!";
        rec.note = "Đặc tả yêu cầu từ chối số buổi âm với HTTP 400; thực tế hệ thống tự gán mặc định 15 buổi nếu không validate.";

        CapturedExecution cap = executeMvc(post("/api/courses")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-COURSE-01");
    }

    // =========================================================================
    // 5. CHỨC NĂNG NHẬP DANH SÁCH SINH VIÊN (UTCID01 .. UTCID10)
    // =========================================================================

    @Test
    @Order(11)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID01 (N): Admin nhập 2 sinh viên mới hợp lệ (2 định dạng ngày sinh)")
    void importStudents_UTCID01_normalTwoNewStudents() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i01@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i01@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV101", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025001", "Nguyễn Văn An", "an.nguyen2025@student.iuh.edu.vn", "Nam", "0903123001", "2004-01-15", "DHKTPM17A"),
                new StudentImportDto("SV2025002", "Trần Thị Bình", "binh.tran2025@student.iuh.edu.vn", "Nữ", "0903123002", "20/02/2004", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID01", "N");
        rec.precondition = "Lớp học phần CS201-01 đang hoạt động; 2 sinh viên chưa có tài khoản trong hệ thống.";
        rec.inputs.put("courseId", course.getId().toString() + " (DHKTPM17A - Nhóm 1)");
        rec.inputs.put("studentListSize", "2");
        rec.inputs.put("studentData", "[SV2025001 (dob=2004-01-15, DHKTPM17A), SV2025002 (dob=20/02/2004, DHKTPM17A)]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 2 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> {
                    if (c.httpStatus != 200 || c.jsonBody == null) return false;
                    if (c.jsonBody.path("importedCount").asInt() != 2 || c.jsonBody.path("enrolledCount").asInt() != 2) {
                        return false;
                    }
                    User s1 = userRepository.findByEmail("an.nguyen2025@student.iuh.edu.vn").orElse(null);
                    User s2 = userRepository.findByEmail("binh.tran2025@student.iuh.edu.vn").orElse(null);
                    return s1 != null && s2 != null
                            && passwordEncoder.matches("1111", s1.getPasswordHash())
                            && LocalDate.of(2004, 1, 15).equals(s1.getDob())
                            && LocalDate.of(2004, 2, 20).equals(s2.getDob())
                            && s1.getClassGroup() != null
                            && "DHKTPM17A".equals(s1.getClassGroup().getName());
                },
                null);
    }

    @Test
    @Order(12)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID02 (N): Giảng viên nhập 1 sinh viên đã có sẵn tài khoản vào lớp học phần mới")
    void importStudents_UTCID02_normalExistingStudentByLecturer() throws Exception {
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i02@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV102", true);
        User existingStudent = seedUser("Lê Hoàng Cường", "cuong.le2025@student.iuh.edu.vn", "1111", Role.STUDENT, "0903123003", "SV2025003", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 2", "CS201-02", semester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto(existingStudent.getStudentCode(), existingStudent.getName(), existingStudent.getEmail(), "Nam", "0903123003", "2004-03-12", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID02", "N");
        rec.precondition = "Tài khoản sinh viên SV2025003 đã tồn tại trong CSDL nhưng chưa ghi danh vào lớp học phần CS201-02.";
        rec.inputs.put("courseId", course.getId().toString() + " (DHKTPM17A - Nhóm 2)");
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025003 - cuong.le2025@student.iuh.edu.vn (đã có tài khoản)]");
        rec.inputs.put("callerRole", "LECTURER");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 1 sinh viên vào lớp học phần DHKTPM17A - Nhóm 2";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(lecturer))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("importedCount").asInt() == 0
                        && c.jsonBody.path("enrolledCount").asInt() == 1,
                null);
    }

    @Test
    @Order(13)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID03 (B): Biên danh sách rỗng [] (0 sinh viên)")
    void importStudents_UTCID03_boundaryEmptyStudentList() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i03@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i03@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV103", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        List<StudentImportDto> dtos = Collections.emptyList();

        UtcCaseRecord rec = newImportRecord("UTCID03", "B");
        rec.precondition = "Lớp học phần CS201-01 đang hoạt động; người gọi có quyền ADMIN.";
        rec.inputs.put("courseId", course.getId().toString());
        rec.inputs.put("studentListSize", "0 (danh sách rỗng [])");
        rec.inputs.put("studentData", "[]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("importedCount").asInt() == 0
                        && c.jsonBody.path("enrolledCount").asInt() == 0
                        && c.jsonBody.path("totalProcessed").asInt() == 0,
                null);
    }

    @Test
    @Order(14)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID04 (B): Biên danh sách 45 sinh viên mới liên tiếp theo mẫu CSV chuẩn IUH")
    void importStudents_UTCID04_boundaryBatch45Students() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i04@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i04@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV104", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Sĩ số 45", "CS201-04", semester, lecturer, 15));

        List<StudentImportDto> dtos = new ArrayList<>();
        for (int i = 1; i <= 45; i++) {
            String code = String.format("SV2025%03d", i);
            String email = String.format("sv%03d.batch@student.iuh.edu.vn", i);
            String phone = String.format("0903123%03d", i);
            dtos.add(new StudentImportDto(code, "Sinh Viên Mẫu " + i, email, (i % 2 == 0) ? "Nữ" : "Nam", phone, "2004-05-10", "DHKTPM17A"));
        }

        UtcCaseRecord rec = newImportRecord("UTCID04", "B");
        rec.precondition = "Lớp học phần CS201-04 đang hoạt động; 45 sinh viên trong danh sách chưa có tài khoản.";
        rec.inputs.put("courseId", course.getId().toString() + " (DHKTPM17A - Sĩ số 45)");
        rec.inputs.put("studentListSize", "45 (kích thước file mẫu CSV chuẩn IUH)");
        rec.inputs.put("studentData", "[SV2025001 .. SV2025045 hợp lệ]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 45 sinh viên vào lớp học phần DHKTPM17A - Sĩ số 45";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("importedCount").asInt() == 45
                        && c.jsonBody.path("enrolledCount").asInt() == 45
                        && c.jsonBody.path("totalProcessed").asInt() == 45,
                null);
    }

    @Test
    @Order(15)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID05 (A): courseId=999999 không tồn tại trả về 404")
    void importStudents_UTCID05_abnormalCourseNotFound() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i05@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025099", "Nguyễn Văn X", "x.nguyen@student.iuh.edu.vn", "Nam", "0903123099", "2004-01-15", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID05", "A");
        rec.precondition = "Người gọi có quyền ADMIN; không tồn tại lớp học phần có ID = 999999 trong CSDL.";
        rec.inputs.put("courseId", "\"999999\" (không tồn tại)");
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025099 - x.nguyen@student.iuh.edu.vn]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Fail (HTTP 404)";
        rec.expectedException = "ResourceNotFoundException";
        rec.expectedLogMessage = "Course section not found: 999999";

        CapturedExecution cap = executeMvc(post("/api/class-groups/999999/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 404 && "ResourceNotFoundException".equals(c.actualException),
                null);
    }

    @Test
    @Order(16)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID06 (A): Nhập sinh viên vào lớp học phần có học kỳ đã kết thúc")
    void importStudents_UTCID06_abnormalEndedSemesterCourse() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i06@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i06@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV106", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester pastSemester = seedSemester("HK1-2024", today.minusMonths(6), today.minusDays(5));
        Course endedCourse = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Kỳ cũ", "CS201-OLD", pastSemester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025010", "Hồ Đăng Khoa", "khoa.ho@student.iuh.edu.vn", "Nam", "0903123010", "2004-10-30", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID06", "A");
        rec.precondition = "Lớp học phần CS201-OLD thuộc học kỳ HK1-2024 có ngày kết thúc endDate ở quá khứ (calculateIsActive = false).";
        rec.inputs.put("courseId", endedCourse.getId().toString() + " (học kỳ đã kết thúc)");
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025010 - khoa.ho@student.iuh.edu.vn]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException";
        rec.expectedLogMessage = "Học phần này đã kết thúc, không thể thêm sinh viên vào lớp!";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + endedCourse.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400
                        && "IllegalArgumentException".equals(c.actualException)
                        && c.actualLogMessage != null
                        && c.actualLogMessage.contains("Học phần này đã kết thúc, không thể thêm sinh viên vào lớp!"),
                null);
    }

    @Test
    @Order(17)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID07 (A): Dòng dữ liệu sinh viên có email trống \"\" bị bỏ qua")
    void importStudents_UTCID07_abnormalBlankEmailSkipped() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i07@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i07@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV107", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025077", "Sinh Viên Thiếu Email", "", "Nam", "0903123077", "2004-07-07", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID07", "A");
        rec.precondition = "Lớp học phần CS201-01 đang hoạt động; dòng dữ liệu import có trường email để trống.";
        rec.inputs.put("courseId", course.getId().toString());
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025077, email=\"\" (trống)]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("importedCount").asInt() == 0
                        && c.jsonBody.path("enrolledCount").asInt() == 0,
                null);
    }

    @Test
    @Order(18)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID08 (A): Nhập lại sinh viên đã ghi danh sẵn trong chính lớp học phần đó")
    void importStudents_UTCID08_abnormalAlreadyEnrolledInSameCourse() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i08@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i08@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV108", true);
        User student = seedUser("Phạm Minh Đức", "duc.pham2025@student.iuh.edu.vn", "1111", Role.STUDENT, "0903123004", "SV2025004", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));
        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(course, student));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025004", "Phạm Minh Đức", "duc.pham2025@student.iuh.edu.vn", "Nam", "0903123004", "2004-04-05", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID08", "A");
        rec.precondition = "Sinh viên SV2025004 đã được ghi danh sẵn trong bảng student_enrollments của lớp CS201-01.";
        rec.inputs.put("courseId", course.getId().toString());
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025004 - duc.pham2025@student.iuh.edu.vn (đã ghi danh sẵn)]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Đã thêm thành công 0 sinh viên vào lớp học phần DHKTPM17A - Nhóm 1";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && c.jsonBody.path("enrolledCount").asInt() == 0
                        && studentEnrollmentRepository.countByCourseId(course.getId()) == 1,
                null);
    }

    @Test
    @Order(19)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID09 (A): Tài khoản STUDENT gọi API nhập danh sách sinh viên bị chặn 403")
    void importStudents_UTCID09_abnormalForbiddenForStudentRole() throws Exception {
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i09@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV109", true);
        User callerStudent = seedUser("Sinh Viên Gọi API", "caller.sv@student.iuh.edu.vn", "1111", Role.STUDENT, "0903123090", "SV2025090", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025091", "Nguyễn Văn Tân", "tan.nguyen@student.iuh.edu.vn", "Nam", "0903123091", "2004-01-01", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID09", "A");
        rec.precondition = "Người dùng đăng nhập với vai trò STUDENT (không có quyền ADMIN hoặc LECTURER).";
        rec.inputs.put("courseId", course.getId().toString());
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025091 - tan.nguyen@student.iuh.edu.vn]");
        rec.inputs.put("callerRole", "STUDENT");
        rec.expectedReturn = "Fail (HTTP 403)";
        rec.expectedException = "AccessDeniedException / AuthorizationDeniedException";
        rec.expectedLogMessage = "Access Denied";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(callerStudent))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 403,
                null);
    }

    @Test
    @Order(20)
    @DisplayName("5. Nhập danh sách sinh viên - UTCID10 (A): Dòng dữ liệu chứa email sai định dạng \"sinhvien-sai-email\"")
    void importStudents_UTCID10_abnormalMalformedEmailFormat() throws Exception {
        User admin = seedUser("Quản Trị Viên", "admin.g2.i10@attendance.com", "admin123", Role.ADMIN, "0902000001", null, true);
        User lecturer = seedUser("GV Phụ Trách", "lec.g2.i10@attendance.com", "lec123", Role.LECTURER, "0902000002", "GV110", true);
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        Subject subject = seedSubject("CS201", "Lập trình hướng đối tượng", dept, 3);
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = seedSemester("HK2-2026", today.minusMonths(1), today.plusMonths(3));
        Course course = courseRepository.saveAndFlush(new Course(subject, "DHKTPM17A - Nhóm 1", "CS201-01", semester, lecturer, 15));

        List<StudentImportDto> dtos = List.of(
                new StudentImportDto("SV2025100", "Sinh Viên Sai Email", "sinhvien-sai-email", "Nam", "0903123100", "2004-02-02", "DHKTPM17A")
        );

        UtcCaseRecord rec = newImportRecord("UTCID10", "A");
        rec.precondition = "Lớp học phần CS201-01 đang hoạt động; dữ liệu sinh viên truyền vào có email không đúng định dạng chuẩn.";
        rec.inputs.put("courseId", course.getId().toString());
        rec.inputs.put("studentListSize", "1");
        rec.inputs.put("studentData", "[SV2025100, email=\"sinhvien-sai-email\" (sai định dạng)]");
        rec.inputs.put("callerRole", "ADMIN");
        rec.expectedReturn = "Fail (HTTP 400) hoặc bỏ qua bản ghi lỗi (enrolledCount=0)";
        rec.expectedException = "IllegalArgumentException / ValidationError";
        rec.expectedLogMessage = "Email không hợp lệ hoặc bỏ qua dòng lỗi (enrolledCount=0)";
        rec.note = "Đặc tả yêu cầu kiểm tra định dạng email khi import; thực tế hệ thống chỉ kiểm tra khác rỗng.";

        CapturedExecution cap = executeMvc(post("/api/class-groups/" + course.getId() + "/students")
                .header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(dtos)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400 || (c.jsonBody != null && c.jsonBody.get("enrolledCount").asInt() == 0),
                "DEF-IMPORT-01");
    }

    // =========================================================================
    // 6. CHỈNH SỬA HỒ SƠ NGƯỜI DÙNG (UTCID01 .. UTCID10)
    // =========================================================================

    @Test
    @Order(21)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID01 (N): Sinh viên cập nhật hợp lệ đầy đủ họ tên, SĐT, giới tính, ngày sinh")
    void updateProfile_UTCID01_normalValidUpdate() throws Exception {
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        ClassGroup nominalClass = seedNominalClass("DHKTPM17A", dept);
        User student = seedUser("Nguyễn Văn Cũ", "sv.p01@student.iuh.edu.vn", "123456", Role.STUDENT, "0901112222", "SV2025201", true);
        student.setClassGroup(nominalClass);
        userRepository.saveAndFlush(student);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("phone", "0988891831");
        body.put("gender", "Nam");
        body.put("dob", "2004-05-15");

        UtcCaseRecord rec = newProfileRecord("UTCID01", "N");
        rec.precondition = "Sinh viên SV2025201 đã đăng nhập hợp lệ (có JWT token).";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "\"0988891831\"");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"2004-05-15\"");
        rec.inputs.put("classGroupId", "null (không truyền)");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv.p01@student.iuh.edu.vn, status=true)";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> {
                    if (c.httpStatus != 200 || c.jsonBody == null) return false;
                    User updated = userRepository.findById(student.getId()).orElse(null);
                    return "Lê Văn A".equals(c.jsonBody.path("name").asText())
                            && "0988891831".equals(c.jsonBody.path("phone").asText())
                            && "Nam".equals(c.jsonBody.path("gender").asText())
                            && updated != null
                            && LocalDate.of(2004, 5, 15).equals(updated.getDob());
                },
                null);
    }

    @Test
    @Order(22)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID02 (B): Họ và tên biên dưới 2 ký tự (name=\"AA\"), giữ nguyên các trường khác")
    void updateProfile_UTCID02_boundaryMinNameTwoChars() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p02@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025202", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "AA");

        UtcCaseRecord rec = newProfileRecord("UTCID02", "B");
        rec.precondition = "Sinh viên SV2025202 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"AA\" (biên dưới 2 ký tự)");
        rec.inputs.put("phone", "null (giữ nguyên \"0988891831\")");
        rec.inputs.put("gender", "null (giữ nguyên \"Nam\")");
        rec.inputs.put("dob", "null (giữ nguyên \"2004-01-15\")");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv.p02@student.iuh.edu.vn, status=true)";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 200
                        && c.jsonBody != null
                        && "AA".equals(c.jsonBody.path("name").asText())
                        && "0988891831".equals(c.jsonBody.path("phone").asText()),
                null);
    }

    @Test
    @Order(23)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID03 (B): Họ và tên biên trên 100 ký tự và xóa ngày sinh (dob=\"\")")
    void updateProfile_UTCID03_boundaryMaxName100CharsAndClearDob() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p03@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025203", true);
        String name100 = "A".repeat(100);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name100);
        body.put("dob", "");

        UtcCaseRecord rec = newProfileRecord("UTCID03", "B");
        rec.precondition = "Sinh viên SV2025203 đã đăng nhập hợp lệ và đang có ngày sinh 2004-01-15.";
        rec.inputs.put("name", "\"AAA...A\" (100 ký tự - biên trên)");
        rec.inputs.put("phone", "null (giữ nguyên)");
        rec.inputs.put("gender", "null (giữ nguyên)");
        rec.inputs.put("dob", "\"\" (xóa ngày sinh)");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Success (HTTP 200)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv.p03@student.iuh.edu.vn, status=true)";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> {
                    if (c.httpStatus != 200 || c.jsonBody == null) return false;
                    User updated = userRepository.findById(student.getId()).orElse(null);
                    return c.jsonBody.path("name").asText().length() == 100
                            && updated != null
                            && updated.getDob() == null;
                },
                null);
    }

    @Test
    @Order(24)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID04 (A): Họ và tên chỉ 1 ký tự (name=\"B\" < 2 ký tự)")
    void updateProfile_UTCID04_abnormalNameTooShortOneChar() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p04@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025204", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "B");
        body.put("phone", "0988891831");
        body.put("gender", "Nam");
        body.put("dob", "2004-05-15");

        UtcCaseRecord rec = newProfileRecord("UTCID04", "A");
        rec.precondition = "Sinh viên SV2025204 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"B\" (1 ký tự < 2 ký tự tối thiểu)");
        rec.inputs.put("phone", "\"0988891831\"");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"2004-05-15\"");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException / Validate Error";
        rec.expectedLogMessage = "Validate Error: Họ và tên phải từ 2 đến 100 ký tự";
        rec.note = "Đặc tả yêu cầu kiểm tra độ dài Họ tên tối thiểu 2 ký tự.";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-PROF-01");
    }

    @Test
    @Order(25)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID05 (A): Họ và tên vượt quá 100 ký tự (105 ký tự)")
    void updateProfile_UTCID05_abnormalNameExceeds100Chars() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p05@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025205", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "A".repeat(105));
        body.put("phone", "0988891831");
        body.put("gender", "Nam");
        body.put("dob", "2004-05-15");

        UtcCaseRecord rec = newProfileRecord("UTCID05", "A");
        rec.precondition = "Sinh viên SV2025205 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"AAA...A\" (105 ký tự > 100 ký tự tối đa)");
        rec.inputs.put("phone", "\"0988891831\"");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"2004-05-15\"");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException / Validate Error";
        rec.expectedLogMessage = "Validate Error: Họ và tên không được vượt quá 100 ký tự";
        rec.note = "Đặc tả yêu cầu kiểm tra độ dài Họ tên tối đa 100 ký tự.";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-PROF-02");
    }

    @Test
    @Order(26)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID06 (A): Số điện thoại chỉ 9 ký tự (phone=\"098889183\")")
    void updateProfile_UTCID06_abnormalPhoneTooShort9Digits() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p06@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025206", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("phone", "098889183");
        body.put("gender", "Nam");
        body.put("dob", "2004-05-15");

        UtcCaseRecord rec = newProfileRecord("UTCID06", "A");
        rec.precondition = "Sinh viên SV2025206 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "\"098889183\" (9 chữ số)");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"2004-05-15\"");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException / Validate Error";
        rec.expectedLogMessage = "Số điện thoại không hợp lệ";
        rec.note = "Đặc tả yêu cầu kiểm tra SĐT đủ 10 chữ số hợp lệ.";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-PROF-03");
    }

    @Test
    @Order(27)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID07 (A): Số điện thoại 11 ký tự (phone=\"09888918311\")")
    void updateProfile_UTCID07_abnormalPhoneTooLong11Digits() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p07@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025207", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("phone", "09888918311");
        body.put("gender", "Nam");
        body.put("dob", "2004-05-15");

        UtcCaseRecord rec = newProfileRecord("UTCID07", "A");
        rec.precondition = "Sinh viên SV2025207 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "\"09888918311\" (11 chữ số)");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"2004-05-15\"");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "IllegalArgumentException / Validate Error";
        rec.expectedLogMessage = "Số điện thoại không hợp lệ";
        rec.note = "Đặc tả yêu cầu kiểm tra SĐT đúng 10 chữ số hợp lệ.";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400,
                "DEF-PROF-04");
    }

    @Test
    @Order(28)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID08 (A): Ngày sinh sai định dạng \"15/05/2004\" trả về HTTP 400 DateTimeParseException")
    void updateProfile_UTCID08_abnormalInvalidDobFormat() throws Exception {
        User student = seedUser("Lê Văn A", "sv.p08@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025208", true);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("phone", "0988891831");
        body.put("gender", "Nam");
        body.put("dob", "15/05/2004");

        UtcCaseRecord rec = newProfileRecord("UTCID08", "A");
        rec.precondition = "Sinh viên SV2025208 đã đăng nhập hợp lệ.";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "\"0988891831\"");
        rec.inputs.put("gender", "\"Nam\"");
        rec.inputs.put("dob", "\"15/05/2004\" (sai chuẩn YYYY-MM-DD)");
        rec.inputs.put("classGroupId", "null");
        rec.expectedReturn = "Fail (HTTP 400)";
        rec.expectedException = "DateTimeParseException";
        rec.expectedLogMessage = "Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD).";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 400 && "DateTimeParseException".equals(c.actualException),
                null);
    }

    @Test
    @Order(29)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID09 (A): Sinh viên cố truyền classGroupId mới nhưng lớp danh nghĩa giữ nguyên")
    void updateProfile_UTCID09_abnormalStudentCannotChangeNominalClass() throws Exception {
        Department dept = seedDepartment("FIT", "Khoa Công nghệ Thông tin");
        ClassGroup oldClass = seedNominalClass("DHKTPM17A", dept);
        ClassGroup newClass = seedNominalClass("DHKTPM17B", dept);
        User student = seedUser("Lê Văn A", "sv.p09@student.iuh.edu.vn", "123456", Role.STUDENT, "0988891831", "SV2025209", true);
        student.setClassGroup(oldClass);
        userRepository.saveAndFlush(student);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("classGroupId", newClass.getId().toString());

        UtcCaseRecord rec = newProfileRecord("UTCID09", "A");
        rec.precondition = "Sinh viên SV2025209 đang thuộc lớp danh nghĩa DHKTPM17A (id=" + oldClass.getId() + "), tồn tại lớp khác DHKTPM17B (id=" + newClass.getId() + ").";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "null (giữ nguyên)");
        rec.inputs.put("gender", "null (giữ nguyên)");
        rec.inputs.put("dob", "null (giữ nguyên)");
        rec.inputs.put("classGroupId", newClass.getId().toString() + " (cố tình đổi sang DHKTPM17B với quyền STUDENT)");
        rec.expectedReturn = "Success (HTTP 200 - bỏ qua classGroupId, giữ nguyên lớp cũ)";
        rec.expectedException = "None";
        rec.expectedLogMessage = "Thao tác người dùng thành công (email=sv.p09@student.iuh.edu.vn, status=true)";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .header("Authorization", bearer(student))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> {
                    if (c.httpStatus != 200 || c.jsonBody == null) return false;
                    User updated = userRepository.findById(student.getId()).orElse(null);
                    return c.jsonBody.path("classGroupId").asLong() == oldClass.getId()
                            && updated != null
                            && updated.getClassGroup() != null
                            && updated.getClassGroup().getId().equals(oldClass.getId());
                },
                null);
    }

    @Test
    @Order(30)
    @DisplayName("6. Chỉnh sửa hồ sơ người dùng - UTCID10 (A): Gọi PUT /api/users/me không đính kèm JWT token")
    void updateProfile_UTCID10_abnormalUnauthenticatedNoJwtToken() throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", "Lê Văn A");
        body.put("phone", "0988891831");

        UtcCaseRecord rec = newProfileRecord("UTCID10", "A");
        rec.precondition = "Request gửi lên không có header Authorization (không có JWT token).";
        rec.inputs.put("name", "\"Lê Văn A\"");
        rec.inputs.put("phone", "\"0988891831\"");
        rec.inputs.put("gender", "null");
        rec.inputs.put("dob", "null");
        rec.inputs.put("classGroupId", "null (không có JWT token)");
        rec.expectedReturn = "Fail (HTTP 401 / HTTP 403)";
        rec.expectedException = "HttpStatus401 / HttpStatus403";
        rec.expectedLogMessage = "Không có nội dung phản hồi / Từ chối truy cập do chưa xác thực";

        CapturedExecution cap = executeMvc(put("/api/users/me")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(body)));

        recordAndVerify(RECORDS, rec, cap,
                c -> c.httpStatus == 401 || c.httpStatus == 403,
                null);
    }
}
