package com.example.attendance.integration;

import com.example.attendance.config.DataInitializer;
import com.example.attendance.dto.AnnouncementRequest;
import com.example.attendance.dto.DeviceTokenRequest;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.example.attendance.security.JwtTokenProvider;
import com.example.attendance.service.AnnouncementService;
import com.example.attendance.service.CourseLessonService;
import com.example.attendance.service.DeviceTokenService;
import com.example.attendance.service.FCMService;
import com.example.attendance.service.MessageService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(NotificationTransactionIntegrationTest.NotificationTestConfig.class)
@TestPropertySource(properties = {
        "spring.main.allow-bean-definition-overriding=true",
        "SERVER_PORT=0",
        "JWT_SECRET=dGhpc19pc19hX3Zlcnlfc2VjdXJlX2p3dF9zZWNyZXRfa2V5XzIwMjZfZm9yX3Rlc3Rpbmc=",
        "JWT_EXPIRATION_MS=86400000",
        "QR_DEFAULT_DURATION_MINUTES=15",
        "CORS_ALLOWED_ORIGINS=*",
        "app.firebase.credentials-path=nonexistent-firebase-test.json"
})
class NotificationTransactionIntegrationTest {

    static class RecordingFCMService extends FCMService {
        record RecordedPush(List<String> tokens, String title, String body, Map<String, String> data) {}

        final List<RecordedPush> pushes = new CopyOnWriteArrayList<>();

        RecordingFCMService(ObjectMapper objectMapper, DeviceTokenService deviceTokenService) {
            super(null, objectMapper, deviceTokenService);
        }

        @Override
        public boolean isFirebaseEnabled() {
            return true;
        }

        @Override
        public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
            pushes.add(new RecordedPush(List.copyOf(tokens), title, body, data != null ? Map.copyOf(data) : Map.of()));
            return tokens.size();
        }
    }

    @TestConfiguration
    static class NotificationTestConfig {
        @Bean
        @Primary
        public DataInitializer dataInitializer() {
            return new DataInitializer(null, null, null, null, null, null, null, null, null, null, null) {
                @Override
                public void run(String... args) {
                }
            };
        }

        @Bean
        @Primary
        public RecordingFCMService recordingFCMService(ObjectMapper objectMapper, DeviceTokenService deviceTokenService) {
            return new RecordingFCMService(objectMapper, deviceTokenService);
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private RecordingFCMService recordingFCMService;
    @Autowired private DeviceTokenService deviceTokenService;
    @Autowired private AnnouncementService announcementService;
    @Autowired private MessageService messageService;

    @Autowired private UserRepository userRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private SemesterRepository semesterRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private StudentEnrollmentRepository studentEnrollmentRepository;
    @Autowired private AnnouncementCourseRepository announcementCourseRepository;
    @Autowired private AnnouncementRepository announcementRepository;
    @Autowired private NotificationLogRepository notificationLogRepository;
    @Autowired private DeviceTokenRepository deviceTokenRepository;
    @Autowired private MessageRepository messageRepository;
    @Autowired private ConversationRepository conversationRepository;

    private User lecturer;
    private User student;
    private Course course;

    @BeforeEach
    void setUp() {
        cleanAll();
        recordingFCMService.pushes.clear();

        lecturer = saveUser("GV Push", "gv.push@test.com", Role.LECTURER, "GV99");
        student = saveUser("SV Push", "sv.push@test.com", Role.STUDENT, "SV99");

        Department dept = departmentRepository.saveAndFlush(new Department("CNTT", "Khoa CNTT"));
        Subject subject = subjectRepository.saveAndFlush(new Subject("CS301", "Di Động", dept, 3));
        LocalDate today = LocalDate.now(CourseLessonService.VN_ZONE);
        Semester semester = semesterRepository.saveAndFlush(
                new Semester("HK1-2027", today.minusDays(10), today.plusMonths(4))
        );
        course = courseRepository.saveAndFlush(new Course(subject, "Lớp Test Push", semester, lecturer, 15));
        studentEnrollmentRepository.saveAndFlush(new StudentEnrollment(course, student));
        deviceTokenService.registerToken(student.getId(), new DeviceTokenRequest("fcm-real-token-student", "Android 14"));
    }

    @AfterEach
    void tearDown() {
        cleanAll();
    }

    private void cleanAll() {
        messageRepository.deleteAll();
        conversationRepository.deleteAll();
        announcementCourseRepository.deleteAll();
        announcementRepository.deleteAll();
        notificationLogRepository.deleteAll();
        deviceTokenRepository.deleteAll();
        studentEnrollmentRepository.deleteAll();
        courseRepository.deleteAll();
        subjectRepository.deleteAll();
        departmentRepository.deleteAll();
        semesterRepository.deleteAll();
        userRepository.deleteAll();
    }

    private User saveUser(String name, String email, Role role, String code) {
        User u = new User(name, email, passwordEncoder.encode("123456"), role, "Nam");
        u.setStudentCode(code);
        u.setStatus(true);
        return userRepository.saveAndFlush(u);
    }

    @Test
    void realTransactionCommit_dispatchesFcmForAnnouncementsAndMessages() {
        announcementService.createAnnouncement(
                lecturer.getId(),
                new AnnouncementRequest("Lịch thi", "Thi vào thứ 6", List.of(course.getId()))
        );
        assertThat(recordingFCMService.pushes).hasSize(1);
        assertThat(recordingFCMService.pushes.get(0).tokens()).containsExactly("fcm-real-token-student");
        assertThat(recordingFCMService.pushes.get(0).data()).containsEntry("type", "ANNOUNCEMENT");

        messageService.sendMessage(lecturer.getId(), new SendMessageRequest(course.getId(), student.getId(), "Nhớ xem thông báo"));
        assertThat(recordingFCMService.pushes).hasSize(2);
        assertThat(recordingFCMService.pushes.get(1).tokens()).containsExactly("fcm-real-token-student");
        assertThat(recordingFCMService.pushes.get(1).data()).containsEntry("type", "MESSAGE");
    }

    @Test
    void testPushEndpoint_returnsDiagnosticSummaryAndDispatchesPush() throws Exception {
        String token = jwtTokenProvider.generateToken(
                student.getId().toString(),
                student.getEmail(),
                student.getRole().name()
        );

        mockMvc.perform(post("/api/notifications/test-push")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firebaseEnabled").value(true))
                .andExpect(jsonPath("$.activeTokenCount").value(1))
                .andExpect(jsonPath("$.nativeFcmCount").value(1))
                .andExpect(jsonPath("$.sentCount").value(1));

        assertThat(recordingFCMService.pushes).hasSize(1);
    }
}
