package com.example.attendance.service;

import com.example.attendance.dto.DeviceTokenRequest;
import com.example.attendance.dto.NotificationResponse;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationPipelineTest {

    @Mock private NotificationLogRepository notificationLogRepository;
    @Mock private DeviceTokenRepository deviceTokenRepository;
    @Mock private UserRepository userRepository;
    @Mock private ConversationRepository conversationRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private MessageAttachmentRepository messageAttachmentRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private StudentEnrollmentRepository studentEnrollmentRepository;

    private FakeFCMService fcmService;
    private List<Map.Entry<String, Object>> wsSent;
    private SimpMessagingTemplate messagingTemplate;
    private DeviceTokenService deviceTokenService;
    private NotificationService notificationService;

    static class FakeFCMService extends FCMService {
        record MulticastCall(List<String> tokens, String title, String body, Map<String, String> data) {}

        final List<MulticastCall> calls = new ArrayList<>();

        FakeFCMService() {
            super(null, new ObjectMapper());
        }

        @Override
        public int sendMulticastNotification(List<String> tokens, String title, String body, Map<String, String> data) {
            calls.add(new MulticastCall(new ArrayList<>(tokens), title, body, data));
            return tokens.size();
        }
    }

    @BeforeEach
    void setUp() {
        fcmService = new FakeFCMService();
        wsSent = new ArrayList<>();
        messagingTemplate = new SimpMessagingTemplate((msg, timeout) -> true) {
            @Override
            public void convertAndSend(String destination, Object payload) {
                wsSent.add(Map.entry(destination, payload));
            }
        };
        deviceTokenService = new DeviceTokenService(deviceTokenRepository, userRepository);
        notificationService = new NotificationService(
                notificationLogRepository,
                deviceTokenService,
                fcmService,
                userRepository,
                new ObjectMapper(),
                messagingTemplate
        );
    }

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void sendToUsers_broadcastsWebSocketAndSendsFcmOnlyAfterCommit() {
        User student1 = new User();
        student1.setId(101L);
        User student2 = new User();
        student2.setId(102L);

        when(userRepository.findAllById(List.of(101L, 102L))).thenReturn(List.of(student1, student2));
        when(notificationLogRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<NotificationLog> logs = inv.getArgument(0);
            long id = 1L;
            for (NotificationLog log : logs) {
                log.setId(id++);
            }
            return logs;
        });

        DeviceToken dt1 = new DeviceToken();
        dt1.setFcmToken("native-fcm-token-101");
        dt1.setIsActive(true);
        when(deviceTokenRepository.findByUserIdInAndIsActiveTrue(List.of(101L, 102L)))
                .thenReturn(List.of(dt1));

        TransactionSynchronizationManager.initSynchronization();

        notificationService.sendToUsers(
                List.of(101L, 102L),
                "ANNOUNCEMENT",
                "Thông báo nghỉ học",
                "Lớp nghỉ ngày mai",
                Map.of("type", "ANNOUNCEMENT", "announcementId", "99")
        );

        // Before commit: neither WebSocket nor FCM should be triggered
        assertThat(wsSent).isEmpty();
        assertThat(fcmService.calls).isEmpty();

        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCommit();
        }

        assertThat(wsSent).hasSize(2);
        assertThat(wsSent.get(0).getKey()).isEqualTo("/queue/notifications/101");
        assertThat(wsSent.get(1).getKey()).isEqualTo("/queue/notifications/102");
        assertThat(wsSent.get(0).getValue()).isInstanceOf(NotificationResponse.class);
        assertThat(fcmService.calls).hasSize(1);
        FakeFCMService.MulticastCall call = fcmService.calls.get(0);
        assertThat(call.tokens()).containsExactly("native-fcm-token-101");
        assertThat(call.title()).isEqualTo("Thông báo nghỉ học");
        assertThat(call.body()).isEqualTo("Lớp nghỉ ngày mai");
        assertThat(call.data()).containsEntry("type", "ANNOUNCEMENT")
                .containsEntry("announcementId", "99");
    }

    @Test
    void deactivateTokens_marksActiveTokensInactive() {
        DeviceToken active = new DeviceToken();
        active.setFcmToken("dead-token-1");
        active.setIsActive(true);

        when(deviceTokenRepository.findByFcmToken("dead-token-1")).thenReturn(Optional.of(active));

        deviceTokenService.deactivateTokens(List.of("dead-token-1", "unknown-token"));

        assertThat(active.getIsActive()).isFalse();
        verify(deviceTokenRepository, times(1)).save(active);
    }

    @Test
    void registerToken_retriesOnceOnConcurrentInsertConflict() {
        User student = new User();
        student.setId(55L);
        DeviceToken existing = new DeviceToken();
        existing.setFcmToken("shared-fcm-token");
        existing.setIsActive(false);

        when(userRepository.findById(55L)).thenReturn(Optional.of(student));
        when(deviceTokenRepository.findByFcmToken("shared-fcm-token"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(existing));
        when(deviceTokenRepository.save(any(DeviceToken.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"))
                .thenAnswer(inv -> inv.getArgument(0));

        deviceTokenService.registerToken(55L, new DeviceTokenRequest("shared-fcm-token", "Android 14"));

        assertThat(existing.getIsActive()).isTrue();
        assertThat(existing.getUser()).isSameAs(student);
        assertThat(existing.getDeviceInfo()).isEqualTo("Android 14");
    }

    @Test
    void sendMessage_dispatchesWebSocketAndMessagePushAfterCommit() {
        User student = new User();
        student.setId(10L);
        student.setName("Nguyễn Văn A");
        student.setRole(Role.STUDENT);
        User lecturer = new User();
        lecturer.setId(20L);
        lecturer.setName("ThS. Trần Văn B");
        lecturer.setRole(Role.LECTURER);

        Semester activeSemester = new Semester();
        activeSemester.setEndDate(LocalDate.now().plusDays(30));

        Course course = new Course();
        course.setId(5L);
        course.setName("Lập trình Web");
        course.setSemester(activeSemester);

        Conversation conv = new Conversation();
        conv.setId(77L);
        conv.setCourse(course);
        conv.setStudent(student);
        conv.setLecturer(lecturer);

        when(conversationRepository.findById(77L)).thenReturn(Optional.of(conv));
        when(userRepository.findById(20L)).thenReturn(Optional.of(lecturer));
        when(messageRepository.save(any(Message.class))).thenAnswer(inv -> {
            Message msg = inv.getArgument(0);
            msg.setId(501L);
            msg.setCreatedAt(Instant.now());
            return msg;
        });

        List<Map<String, Object>> capturedPushes = new ArrayList<>();
        NotificationService spyNotificationService = new NotificationService(
                notificationLogRepository,
                deviceTokenService,
                fcmService,
                userRepository,
                new ObjectMapper(),
                messagingTemplate
        ) {
            @Override
            public void sendPushOnlyToUser(Long userId, String title, String body, Map<String, String> data) {
                capturedPushes.add(Map.of(
                        "userId", userId,
                        "title", title,
                        "body", body,
                        "data", data
                ));
            }
        };

        MessageService messageService = new MessageService(
                conversationRepository,
                messageRepository,
                messageAttachmentRepository,
                null,
                userRepository,
                courseRepository,
                studentEnrollmentRepository,
                spyNotificationService,
                messagingTemplate
        );

        TransactionSynchronizationManager.initSynchronization();
        messageService.sendMessage(20L, new SendMessageRequest(77L, "Chào em, nhớ nộp bài nhé"));

        assertThat(wsSent).isEmpty();
        assertThat(capturedPushes).isEmpty();

        for (TransactionSynchronization sync : TransactionSynchronizationManager.getSynchronizations()) {
            sync.afterCommit();
        }

        assertThat(wsSent).extracting(Map.Entry::getKey)
                .containsExactly("/queue/messages/10", "/queue/messages/20");
        assertThat(capturedPushes).hasSize(1);
        assertThat(capturedPushes.get(0).get("userId")).isEqualTo(10L);
        assertThat(capturedPushes.get(0).get("title")).isEqualTo("ThS. Trần Văn B (Lập trình Web)");
        assertThat(capturedPushes.get(0).get("body")).isEqualTo("Chào em, nhớ nộp bài nhé");
        @SuppressWarnings("unchecked")
        Map<String, String> data = (Map<String, String>) capturedPushes.get(0).get("data");
        assertThat(data).containsEntry("type", "MESSAGE")
                .containsEntry("conversationId", "77")
                .containsEntry("senderId", "20")
                .containsEntry("senderName", "ThS. Trần Văn B")
                .containsEntry("courseName", "Lập trình Web");
    }

    @Test
    void sendTestPushToUser_reportsTokenBreakdownAndDispatchesMulticast() {
        when(deviceTokenRepository.findByUserIdAndIsActiveTrue(10L)).thenReturn(List.of(
                tokenEntity("fcm-native-token-123"),
                tokenEntity("ExponentPushToken[abc]"),
                tokenEntity("mock-device-push-token")
        ));

        Map<String, Object> result = notificationService.sendTestPushToUser(10L);

        assertThat(result).containsEntry("firebaseEnabled", false)
                .containsEntry("activeTokenCount", 3)
                .containsEntry("nativeFcmCount", 1)
                .containsEntry("expoCount", 1)
                .containsEntry("mockCount", 1)
                .containsEntry("sentCount", 3);
        assertThat(fcmService.calls).hasSize(1);
    }

    private DeviceToken tokenEntity(String value) {
        DeviceToken dt = new DeviceToken();
        dt.setFcmToken(value);
        dt.setIsActive(true);
        return dt;
    }
}
