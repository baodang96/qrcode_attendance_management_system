package com.example.attendance.utc;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.example.attendance.config.DataInitializer;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.security.JwtTokenProvider;
import com.example.attendance.service.*;
import com.example.attendance.controller.ChatWebSocketController;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import org.junit.jupiter.api.Assertions;
import org.slf4j.LoggerFactory;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * Lớp cơ sở kiểm thử tích hợp cho toàn bộ 9 nhóm chức năng theo mẫu báo cáo Unit Test Case (UTC).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(UtcBaseIntegrationTest.NoOpStartupTestConfig.class)
@TestPropertySource(properties = {
        "spring.main.allow-bean-definition-overriding=true",
        "SERVER_PORT=0",
        "JWT_SECRET=dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjZfZm9yX3Rlc3Rpbmc=",
        "JWT_EXPIRATION_MS=1800000",
        "JWT_REFRESH_EXPIRATION_MS=604800000",
        "QR_DEFAULT_DURATION_MINUTES=15",
        "CORS_ALLOWED_ORIGINS=*",
        "app.firebase.credentials-path=nonexistent-firebase-test.json"
})
@Transactional
public abstract class UtcBaseIntegrationTest {

    @TestConfiguration
    public static class NoOpStartupTestConfig {
        @Bean
        @Primary
        public DataInitializer dataInitializer() {
            return new DataInitializer(null, null, null, null, null, null, null, null, null, null, null) {
                @Override
                public void run(String... args) {
                    // Tắt nạp dữ liệu mẫu tự động để môi trường H2 kiểm thử hoàn toàn cô lập
                }
            };
        }
    }

    @Autowired protected MockMvc mockMvc;
    @Autowired protected ObjectMapper objectMapper;
    @Autowired protected JwtTokenProvider jwtTokenProvider;
    @Autowired protected PasswordEncoder passwordEncoder;

    @Autowired protected UserRepository userRepository;
    @Autowired protected DepartmentRepository departmentRepository;
    @Autowired protected SubjectRepository subjectRepository;
    @Autowired protected SemesterRepository semesterRepository;
    @Autowired protected ClassGroupRepository classGroupRepository;
    @Autowired protected CourseRepository courseRepository;
    @Autowired protected CourseLessonRepository courseLessonRepository;
    @Autowired protected ClassSessionRepository classSessionRepository;
    @Autowired protected StudentEnrollmentRepository studentEnrollmentRepository;
    @Autowired protected AttendanceRecordRepository attendanceRecordRepository;
    @Autowired protected ConversationRepository conversationRepository;
    @Autowired protected MessageRepository messageRepository;
    @Autowired protected StudyPeriodRepository studyPeriodRepository;

    @Autowired protected AuthService authService;
    @Autowired protected SessionService sessionService;
    @Autowired protected QrCodeService qrCodeService;
    @Autowired protected AttendanceService attendanceService;
    @Autowired protected UserService userService;
    @Autowired protected CourseLessonService courseLessonService;
    @Autowired protected MessageService messageService;
    @Autowired protected ChatWebSocketController chatWebSocketController;

    public static class CapturedExecution {
        public int httpStatus;
        public String responseBody;
        public JsonNode jsonBody;
        public Throwable exception;
        public String actualReturn;
        public String actualException;
        public String actualLogMessage;
        public List<String> slf4jLogs = new ArrayList<>();
    }

    protected String bearer(User user) {
        String token = jwtTokenProvider.generateToken(
                user.getId().toString(), user.getEmail(), user.getRole().name());
        return "Bearer " + token;
    }

    protected User seedUser(String name, String email, String rawPassword, Role role, String phone, String studentCode, Boolean status) {
        User u = new User(name, email, passwordEncoder.encode(rawPassword), role, "Nam", phone, LocalDate.of(2004, 1, 15));
        u.setStudentCode(studentCode);
        u.setStatus(status != null ? status : true);
        return userRepository.saveAndFlush(u);
    }

    protected Department seedDepartment(String code, String name) {
        return departmentRepository.saveAndFlush(new Department(code, name));
    }

    protected Subject seedSubject(String code, String name, Department dept, int credits) {
        return subjectRepository.saveAndFlush(new Subject(code, name, dept, credits));
    }

    protected Semester seedSemester(String name, LocalDate start, LocalDate end) {
        return semesterRepository.saveAndFlush(new Semester(name, start, end));
    }

    protected ClassGroup seedNominalClass(String name, Department dept) {
        return classGroupRepository.saveAndFlush(new ClassGroup(name, dept));
    }

    protected CapturedExecution executeMvc(MockHttpServletRequestBuilder reqBuilder) {
        Logger appLogger = (Logger) LoggerFactory.getLogger("com.example.attendance");
        ListAppender<ILoggingEvent> listAppender = new ListAppender<>();
        listAppender.start();
        appLogger.addAppender(listAppender);

        CapturedExecution cap = new CapturedExecution();
        try {
            MvcResult res = mockMvc.perform(reqBuilder
                    .characterEncoding("UTF-8")
                    .accept(MediaType.APPLICATION_JSON, MediaType.IMAGE_PNG, MediaType.ALL))
                    .andReturn();
            cap.httpStatus = res.getResponse().getStatus();
            String contentType = res.getResponse().getContentType();
            if (contentType != null && contentType.contains("image/png")) {
                byte[] bytes = res.getResponse().getContentAsByteArray();
                cap.responseBody = "PNG_BYTES[length=" + bytes.length + "]";
            } else {
                cap.responseBody = res.getResponse().getContentAsString(StandardCharsets.UTF_8);
            }
            cap.exception = res.getResolvedException();

            if (cap.responseBody != null && cap.responseBody.trim().startsWith("{") || (cap.responseBody != null && cap.responseBody.trim().startsWith("["))) {
                try {
                    cap.jsonBody = objectMapper.readTree(cap.responseBody);
                } catch (Exception ignored) {}
            }

            boolean ok = cap.httpStatus >= 200 && cap.httpStatus < 300;
            cap.actualReturn = (ok ? "Success" : "Fail") + " (HTTP " + cap.httpStatus + ")";
            cap.actualException = cap.exception != null ? cap.exception.getClass().getSimpleName() : (ok ? "None" : "HttpStatus" + cap.httpStatus);

            List<String> logs = listAppender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .collect(Collectors.toList());
            cap.slf4jLogs.addAll(logs);

            String apiMsg = extractMessage(cap.jsonBody, cap.responseBody, ok);
            if (!logs.isEmpty() && (apiMsg == null || apiMsg.isBlank())) {
                cap.actualLogMessage = String.join(" | ", logs);
            } else if (!logs.isEmpty()) {
                cap.actualLogMessage = apiMsg + " [Log: " + String.join("; ", logs) + "]";
            } else {
                cap.actualLogMessage = apiMsg != null ? apiMsg : "";
            }
        } catch (Exception ex) {
            Throwable cause = ex.getCause() != null ? ex.getCause() : ex;
            cap.httpStatus = 500;
            cap.exception = cause;
            cap.actualReturn = "Fail (Exception)";
            cap.actualException = cause.getClass().getSimpleName();
            cap.actualLogMessage = cause.getMessage() != null ? cause.getMessage() : cause.toString();
        } finally {
            appLogger.detachAppender(listAppender);
            listAppender.stop();
        }
        return cap;
    }

    @FunctionalInterface
    public interface ThrowingSupplier<T> {
        T get() throws Exception;
    }

    protected <T> CapturedExecution executeDirect(ThrowingSupplier<T> action, java.util.function.Function<T, String> successMsgExtractor) {
        Logger appLogger = (Logger) LoggerFactory.getLogger("com.example.attendance");
        ListAppender<ILoggingEvent> listAppender = new ListAppender<>();
        listAppender.start();
        appLogger.addAppender(listAppender);

        CapturedExecution cap = new CapturedExecution();
        try {
            T val = action.get();
            cap.httpStatus = 200;
            cap.actualReturn = "Success";
            cap.actualException = "None";
            String msg = successMsgExtractor != null ? successMsgExtractor.apply(val) : (val != null ? val.toString() : "OK");
            List<String> logs = listAppender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .collect(Collectors.toList());
            cap.slf4jLogs.addAll(logs);
            cap.actualLogMessage = logs.isEmpty() ? msg : (msg + " [Log: " + String.join("; ", logs) + "]");
        } catch (Throwable ex) {
            cap.httpStatus = 400;
            cap.exception = ex;
            cap.actualReturn = "Fail";
            cap.actualException = ex.getClass().getSimpleName();
            List<String> logs = listAppender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .collect(Collectors.toList());
            cap.slf4jLogs.addAll(logs);
            String errMsg = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            cap.actualLogMessage = logs.isEmpty() ? errMsg : (errMsg + " [Log: " + String.join("; ", logs) + "]");
        } finally {
            appLogger.detachAppender(listAppender);
            listAppender.stop();
        }
        return cap;
    }

    private String extractMessage(JsonNode json, String raw, boolean ok) {
        if (json != null && json.isObject()) {
            if (json.hasNonNull("message")) {
                return json.get("message").asText();
            }
            if (json.hasNonNull("details") && json.get("details").isObject()) {
                List<String> parts = new ArrayList<>();
                json.get("details").fields().forEachRemaining(e -> parts.add(e.getKey() + ": " + e.getValue().asText()));
                return "Validation failed (" + String.join("; ", parts) + ")";
            }
            if (ok) {
                if (json.hasNonNull("token") && json.hasNonNull("role")) {
                    return "Đăng nhập thành công (role=" + json.get("role").asText() + ")";
                }
                if (json.hasNonNull("qrToken") && json.hasNonNull("status")) {
                    return "Tạo phiên QR thành công (status=" + json.get("status").asText() + ")";
                }
                if (json.hasNonNull("conversationId") && json.size() == 1) {
                    return "Mở/tạo hội thoại thành công (conversationId=" + json.get("conversationId").asText() + ")";
                }
                if (json.hasNonNull("content") && json.hasNonNull("senderId")) {
                    return "Gửi tin nhắn thành công: \"" + json.get("content").asText() + "\"";
                }
                if (json.hasNonNull("code") && json.hasNonNull("totalSessions")) {
                    return "Tạo lớp học phần thành công (code=" + json.get("code").asText() + ", name=" + json.get("name").asText() + ")";
                }
                if (json.hasNonNull("email") && json.hasNonNull("status")) {
                    return "Thao tác người dùng thành công (email=" + json.get("email").asText() + ", status=" + json.get("status").asText() + ")";
                }
            }
        }
        if (json != null && json.isArray() && ok) {
            return "Thành công (trả về danh sách " + json.size() + " bản ghi)";
        }
        if (raw != null && raw.startsWith("PNG_BYTES")) {
            return "Sinh ảnh QR PNG thành công (" + raw + ")";
        }
        return ok ? "Thực thi thành công" : (raw != null && !raw.isBlank() ? raw : "Không có nội dung phản hồi");
    }

    protected void recordAndVerify(
            List<UtcCaseRecord> collector,
            UtcCaseRecord rec,
            CapturedExecution cap,
            Predicate<CapturedExecution> specPassPredicate,
            String candidateDefectId) {

        rec.actualReturn = cap.actualReturn;
        rec.actualException = cap.actualException;
        rec.actualLogMessage = cap.actualLogMessage;
        rec.executedDate = LocalDate.now(CourseLessonService.VN_ZONE).toString();

        boolean passed = specPassPredicate.test(cap);
        rec.status = passed ? "P" : "F";
        rec.defectId = passed ? "" : (candidateDefectId != null ? candidateDefectId : "DEF-AUTO");
        collector.add(rec);

        if ("true".equalsIgnoreCase(System.getProperty("utc.enforceSpec")) && !passed) {
            Assertions.fail("[" + rec.functionCode + " - " + rec.utcid + "] Spec check failed. Expected return="
                    + rec.expectedReturn + ", exception=" + rec.expectedException
                    + " | Actual return=" + rec.actualReturn + ", exception=" + cap.actualException
                    + ", log=" + cap.actualLogMessage);
        }
    }

    protected static void writeRecordsToFile(String fileName, List<UtcCaseRecord> records) {
        try {
            ObjectMapper mapper = new ObjectMapper().enable(SerializationFeature.INDENT_OUTPUT);
            File dir = new File("target/utc-results");
            if (!dir.exists()) {
                dir.mkdirs();
            }
            List<UtcCaseRecord> sorted = new ArrayList<>(records);
            sorted.sort(Comparator.comparing((UtcCaseRecord r) -> r.functionCode).thenComparing(r -> r.utcid));
            mapper.writeValue(new File(dir, fileName), sorted);
        } catch (Exception e) {
            throw new RuntimeException("Failed to write UTC JSON output: " + fileName, e);
        }
    }
}
