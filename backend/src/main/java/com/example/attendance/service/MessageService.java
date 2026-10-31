package com.example.attendance.service;

import com.example.attendance.dto.ConversationDTO;
import com.example.attendance.dto.MessageDTO;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class MessageService {

    private static final Logger log = LoggerFactory.getLogger(MessageService.class);

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final StudentEnrollmentRepository studentEnrollmentRepository;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;

    public MessageService(ConversationRepository conversationRepository,
                          MessageRepository messageRepository,
                          UserRepository userRepository,
                          CourseRepository courseRepository,
                          StudentEnrollmentRepository studentEnrollmentRepository,
                          NotificationService notificationService,
                          SimpMessagingTemplate messagingTemplate) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Lấy hoặc tạo cuộc hội thoại giữa Sinh viên và Giảng viên trong 1 lớp học phần.
     * BẮT BUỘC: Kiểm tra sinh viên có ghi danh trong lớp học phần của giảng viên đó.
     */
    @Transactional
    public Conversation getOrCreateConversation(Long courseId, Long currentUserId, Long targetUserId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));

        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng hiện tại"));

        User targetUser = userRepository.findById(targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đối phương"));

        if (currentUser.getRole() == Role.ADMIN || targetUser.getRole() == Role.ADMIN) {
            throw new IllegalArgumentException("Hệ thống chỉ hỗ trợ nhắn tin giữa Sinh viên và Giảng viên trong lớp học phần");
        }

        // Kiểm tra học kỳ đã kết thúc chưa
        if (course.getSemester() != null && course.getSemester().getEndDate() != null
                && java.time.LocalDate.now().isAfter(course.getSemester().getEndDate())) {
            throw new IllegalArgumentException("Học kỳ của lớp học phần này đã kết thúc. Không thể tạo cuộc trò chuyện mới");
        }

        User student;
        User lecturer;

        if (currentUser.getRole() == Role.STUDENT) {
            student = currentUser;
            lecturer = targetUser;

            if (course.getLecturer() == null || !course.getLecturer().getId().equals(lecturer.getId())) {
                throw new IllegalArgumentException("Người nhận không phải là Giảng viên phụ trách lớp học phần này");
            }

            // Kiểm tra sinh viên có ghi danh trong lớp hay không
            boolean isEnrolled = studentEnrollmentRepository.existsByCourseIdAndStudentId(courseId, student.getId());
            if (!isEnrolled) {
                throw new IllegalArgumentException("Bạn chỉ có thể nhắn tin cho Giảng viên nếu bạn có trong danh sách lớp học phần này");
            }
        } else if (currentUser.getRole() == Role.LECTURER) {
            lecturer = currentUser;
            student = targetUser;

            if (course.getLecturer() == null || !course.getLecturer().getId().equals(lecturer.getId())) {
                throw new IllegalArgumentException("Bạn không phụ trách lớp học phần này");
            }

            boolean isEnrolled = studentEnrollmentRepository.existsByCourseIdAndStudentId(courseId, student.getId());
            if (!isEnrolled) {
                throw new IllegalArgumentException("Sinh viên này không nằm trong danh sách lớp học phần của bạn");
            }
        } else {
            throw new IllegalArgumentException("Chỉ Sinh viên và Giảng viên mới có thể nhắn tin");
        }

        return conversationRepository.findByCourseIdAndStudentId(courseId, student.getId())
                .orElseGet(() -> {
                    Conversation newConv = new Conversation(course, student, lecturer);
                    return conversationRepository.save(newConv);
                });
    }

    /**
     * Lấy danh sách các cuộc hội thoại của user
     */
    @Transactional(readOnly = true)
    public List<ConversationDTO> getConversationsForUser(Long userId) {
        List<Conversation> conversations = conversationRepository.findAllByUserId(userId);
        List<ConversationDTO> dtos = new ArrayList<>();

        for (Conversation conv : conversations) {
            Message lastMsg = messageRepository.findFirstByConversationIdOrderByCreatedAtDesc(conv.getId()).orElse(null);
            long unread = messageRepository.countByConversationIdAndSenderIdNotAndIsReadFalse(conv.getId(), userId);
            dtos.add(ConversationDTO.from(conv, userId, lastMsg, unread));
        }

        return dtos;
    }

    /**
     * Lấy lịch sử tin nhắn trong cuộc hội thoại
     */
    @Transactional(readOnly = true)
    public List<MessageDTO> getMessages(Long conversationId, Long currentUserId) {
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cuộc hội thoại"));

        // Kiểm tra quyền truy cập
        if (!conversation.getStudent().getId().equals(currentUserId) &&
            !conversation.getLecturer().getId().equals(currentUserId)) {
            throw new IllegalArgumentException("Bạn không có quyền truy cập cuộc hội thoại này");
        }

        return messageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId)
                .stream()
                .map(MessageDTO::new)
                .collect(Collectors.toList());
    }

    /**
     * Gửi tin nhắn và broadcast real-time + push notification
     */
    @Transactional
    public MessageDTO sendMessage(Long senderId, SendMessageRequest request) {
        Conversation conversation;

        if (request.getConversationId() != null) {
            conversation = conversationRepository.findById(request.getConversationId())
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cuộc hội thoại"));

            if (!conversation.getStudent().getId().equals(senderId) &&
                !conversation.getLecturer().getId().equals(senderId)) {
                throw new IllegalArgumentException("Bạn không tham gia cuộc hội thoại này");
            }
        } else if (request.getCourseId() != null && request.getRecipientId() != null) {
            conversation = getOrCreateConversation(request.getCourseId(), senderId, request.getRecipientId());
        } else {
            throw new IllegalArgumentException("Cần cung cấp conversationId hoặc courseId và recipientId");
        }

        // Kiểm tra học kỳ đã kết thúc chưa
        if (conversation.getCourse() != null && conversation.getCourse().getSemester() != null
                && conversation.getCourse().getSemester().getEndDate() != null
                && java.time.LocalDate.now().isAfter(conversation.getCourse().getSemester().getEndDate())) {
            throw new IllegalArgumentException("Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không thể gửi tin nhắn mới");
        }

        User sender = userRepository.findById(senderId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người gửi"));

        Message message = new Message(conversation, sender, request.getContent().trim());
        message = messageRepository.save(message);

        conversation.setUpdatedAt(Instant.now());
        conversationRepository.save(conversation);

        MessageDTO dto = new MessageDTO(message);

        // Xác định người nhận
        User recipient = conversation.getStudent().getId().equals(senderId)
                ? conversation.getLecturer()
                : conversation.getStudent();

        // 1. Broadcast real-time qua WebSocket STOMP
        try {
            messagingTemplate.convertAndSend("/queue/messages/" + recipient.getId(), dto);
            messagingTemplate.convertAndSend("/queue/messages/" + sender.getId(), dto);
            log.info("Broadcasted message {} via WebSocket to recipient {} and sender {}", message.getId(), recipient.getId(), sender.getId());
        } catch (Exception e) {
            log.warn("Failed to broadcast WebSocket message: {}", e.getMessage());
        }

        // 2. Chỉ gửi Push Notification qua FCM tới thiết bị di động, KHÔNG lưu vào NotificationLog (tránh lẫn vào chuông thông báo)
        try {
            String notiTitle = sender.getName() + " (" + conversation.getCourse().getName() + ")";
            String notiBody = message.getContent();
            Map<String, String> data = Map.of(
                    "type", "MESSAGE",
                    "conversationId", conversation.getId().toString(),
                    "senderId", sender.getId().toString()
            );
            notificationService.sendPushOnlyToUser(recipient.getId(), notiTitle, notiBody, data);
        } catch (Exception e) {
            log.warn("Failed to trigger push notification for message: {}", e.getMessage());
        }

        return dto;
    }

    /**
     * Đánh dấu các tin nhắn trong hội thoại là đã đọc
     */
    @Transactional
    public void markMessagesAsRead(Long conversationId, Long readerId) {
        messageRepository.markAllAsRead(conversationId, readerId);
    }
}
