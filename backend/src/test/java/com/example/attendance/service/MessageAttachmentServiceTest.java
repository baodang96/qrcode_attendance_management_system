package com.example.attendance.service;

import com.example.attendance.dto.ConversationDTO;
import com.example.attendance.dto.MessageDTO;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MessageAttachmentServiceTest {

    @Mock private ConversationRepository conversationRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private MessageAttachmentRepository messageAttachmentRepository;
    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private StudentEnrollmentRepository studentEnrollmentRepository;

    private FakeS3StorageService fakeS3StorageService;
    private List<String> wsDestinations;
    private List<String> pushBodies;
    private MessageService messageService;

    private User student;
    private User lecturer;
    private Course course;
    private Semester activeSemester;
    private Conversation conversation;

    private static <T> ObjectProvider<T> emptyProvider() {
        return new ObjectProvider<>() {
            @Override public T getObject() throws BeansException { return null; }
            @Override public T getObject(Object... args) throws BeansException { return null; }
            @Override public T getIfAvailable() throws BeansException { return null; }
            @Override public T getIfUnique() throws BeansException { return null; }
        };
    }

    static class FakeS3StorageService extends S3StorageService {
        boolean fakeEnabled = true;
        final List<String> uploadedKeys = new ArrayList<>();
        final List<String> deletedKeys = new ArrayList<>();

        FakeS3StorageService() {
            super(emptyProvider(), emptyProvider(), false, "test-bucket", 60);
        }

        @Override
        public boolean isEnabled() {
            return fakeEnabled;
        }

        @Override
        public String uploadChatAttachment(Long conversationId, ValidatedAttachment validated) {
            if (!fakeEnabled) {
                throw new IllegalStateException("Chức năng lưu trữ tệp AWS S3 chưa được cấu hình trên máy chủ");
            }
            String key = "chat/conv-" + conversationId + "/test_" + validated.sanitizedKeySuffix();
            uploadedKeys.add(key);
            return key;
        }

        @Override
        public String generateViewUrl(String s3Key, String contentType) {
            return "https://s3.example/view/" + s3Key;
        }

        @Override
        public String generateDownloadUrl(String s3Key, String contentType, String originalFileName) {
            return "https://s3.example/download/" + s3Key;
        }

        @Override
        public void deleteObjects(List<String> keys) {
            if (keys != null) {
                deletedKeys.addAll(keys);
            }
        }
    }

    @BeforeEach
    void setUp() {
        fakeS3StorageService = new FakeS3StorageService();
        wsDestinations = new ArrayList<>();
        pushBodies = new ArrayList<>();

        SimpMessagingTemplate fakeMessagingTemplate = new SimpMessagingTemplate((msg, timeout) -> true) {
            @Override
            public void convertAndSend(String destination, Object payload) {
                wsDestinations.add(destination);
            }
        };

        NotificationService fakeNotificationService = new NotificationService(null, null, null, null, null) {
            @Override
            public void sendPushOnlyToUser(Long userId, String title, String body, Map<String, String> data) {
                pushBodies.add(userId + ":" + body);
            }
        };

        messageService = new MessageService(
                conversationRepository,
                messageRepository,
                messageAttachmentRepository,
                fakeS3StorageService,
                userRepository,
                courseRepository,
                studentEnrollmentRepository,
                fakeNotificationService,
                fakeMessagingTemplate
        );

        student = new User();
        student.setId(10L);
        student.setName("Nguyễn Văn A");
        student.setRole(Role.STUDENT);

        lecturer = new User();
        lecturer.setId(20L);
        lecturer.setName("TS. Trần Văn B");
        lecturer.setRole(Role.LECTURER);

        activeSemester = new Semester();
        activeSemester.setId(1L);
        activeSemester.setName("HK1 2026-2027");
        activeSemester.setEndDate(LocalDate.now().plusMonths(2));

        course = new Course();
        course.setId(100L);
        course.setName("Lập trình Java");
        course.setCode("DHKTPM18A");
        course.setLecturer(lecturer);
        course.setSemester(activeSemester);

        conversation = new Conversation(course, student, lecturer);
        conversation.setId(5L);
    }

    private MockMultipartFile validJpeg(String name) {
        byte[] bytes = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        return new MockMultipartFile("files", name, "image/jpeg", bytes);
    }

    private MockMultipartFile validPdf(String name) {
        byte[] bytes = "%PDF-1.7\nhello".getBytes(StandardCharsets.US_ASCII);
        return new MockMultipartFile("files", name, "application/pdf", bytes);
    }

    @Test
    void sendMessageWithAttachments_mixedImageAndPdf_uploadsSavesAndBroadcasts() {
        MockMultipartFile img = validJpeg("anh1.jpg");
        MockMultipartFile pdf = validPdf("don-xin-nghi.pdf");

        when(conversationRepository.findById(5L)).thenReturn(Optional.of(conversation));
        when(userRepository.findById(10L)).thenReturn(Optional.of(student));
        when(messageRepository.save(any(Message.class))).thenAnswer(inv -> {
            Message m = inv.getArgument(0);
            m.setId(99L);
            m.setCreatedAt(Instant.now());
            long attId = 1L;
            for (MessageAttachment att : m.getAttachments()) {
                att.setId(attId++);
            }
            return m;
        });

        MessageDTO dto = messageService.sendMessageWithAttachments(
                10L, 5L, null, null, "Em gửi đơn và ảnh ạ", List.of(img, pdf));

        assertThat(dto.getId()).isEqualTo(99L);
        assertThat(dto.getMessageType()).isEqualTo("MIXED");
        assertThat(dto.getContent()).isEqualTo("Em gửi đơn và ảnh ạ");
        assertThat(dto.getAttachments()).hasSize(2);
        assertThat(dto.getAttachments().get(0).getType()).isEqualTo("IMAGE");
        assertThat(dto.getAttachments().get(0).getViewUrl()).contains("https://s3.example/view/");
        assertThat(dto.getAttachments().get(1).getType()).isEqualTo("PDF");
        assertThat(dto.getAttachments().get(1).getDownloadUrl()).contains("https://s3.example/download/");

        assertThat(wsDestinations).containsExactly("/queue/messages/20", "/queue/messages/10");
        assertThat(pushBodies).containsExactly("20:Em gửi đơn và ảnh ạ");
    }

    @Test
    void sendMessageWithAttachments_rollsBackS3ObjectsWhenDbSaveFails() {
        MockMultipartFile img = validJpeg("anh1.jpg");
        when(conversationRepository.findById(5L)).thenReturn(Optional.of(conversation));
        when(userRepository.findById(10L)).thenReturn(Optional.of(student));
        when(messageRepository.save(any(Message.class))).thenThrow(new RuntimeException("DB error"));

        assertThatThrownBy(() -> messageService.sendMessageWithAttachments(10L, 5L, null, null, "", List.of(img)))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("DB error");

        assertThat(fakeS3StorageService.uploadedKeys).containsExactly("chat/conv-5/test_anh1.jpg");
        assertThat(fakeS3StorageService.deletedKeys).containsExactly("chat/conv-5/test_anh1.jpg");
    }

    @Test
    void sendMessageWithAttachments_rejectsMoreThan5Files() {
        List<MultipartFile> sixFiles = List.of(
                validJpeg("1.jpg"), validJpeg("2.jpg"), validJpeg("3.jpg"),
                validJpeg("4.jpg"), validJpeg("5.jpg"), validJpeg("6.jpg"));

        assertThatThrownBy(() -> messageService.sendMessageWithAttachments(10L, 5L, null, null, "", sixFiles))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tối đa 5");
    }

    @Test
    void sendMessageWithAttachments_rejectsWhenSemesterEnded() {
        activeSemester.setEndDate(LocalDate.now().minusDays(1));
        when(conversationRepository.findById(5L)).thenReturn(Optional.of(conversation));

        assertThatThrownBy(() -> messageService.sendMessageWithAttachments(10L, 5L, null, null, "", List.of(validPdf("a.pdf"))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Học kỳ");
    }

    @Test
    void refreshAttachmentUrls_rejectsOutsiderAndAllowsParticipant() {
        Message msg = new Message(conversation, student, "");
        msg.setId(1L);
        MessageAttachment att = new MessageAttachment(msg, AttachmentType.PDF, "chat/conv-5/k.pdf", "k.pdf", "application/pdf", 123L, 0);
        att.setId(77L);

        when(messageAttachmentRepository.findByIdWithConversation(77L)).thenReturn(Optional.of(att));

        assertThatThrownBy(() -> messageService.refreshAttachmentUrls(77L, 999L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không có quyền");

        Map<String, Object> urls = messageService.refreshAttachmentUrls(77L, 20L);
        assertThat(urls.get("viewUrl")).isEqualTo("https://s3.example/view/chat/conv-5/k.pdf");
        assertThat(urls.get("downloadUrl")).isEqualTo("https://s3.example/download/chat/conv-5/k.pdf");
    }

    @Test
    void conversationPreview_formatsImagePdfAndMixedCleanly() {
        Message imgMsg = new Message(conversation, student, "");
        imgMsg.setMessageType(MessageType.IMAGE);
        MessageAttachment a1 = new MessageAttachment(imgMsg, AttachmentType.IMAGE, "k1", "1.jpg", "image/jpeg", 10L, 0);
        MessageAttachment a2 = new MessageAttachment(imgMsg, AttachmentType.IMAGE, "k2", "2.jpg", "image/jpeg", 10L, 1);
        MessageAttachment p1 = new MessageAttachment(imgMsg, AttachmentType.PDF, "k3", "bao-cao.pdf", "application/pdf", 20L, 2);

        assertThat(ConversationDTO.buildLastMessagePreview(imgMsg, List.of(a1))).isEqualTo("[Hình ảnh]");
        assertThat(ConversationDTO.buildLastMessagePreview(imgMsg, List.of(a1, a2))).isEqualTo("[2 hình ảnh]");
        assertThat(ConversationDTO.buildLastMessagePreview(imgMsg, List.of(p1))).isEqualTo("[PDF] bao-cao.pdf");
        assertThat(ConversationDTO.buildLastMessagePreview(imgMsg, List.of(a1, a2, p1))).isEqualTo("[2 ảnh, 1 PDF]");
    }
}
