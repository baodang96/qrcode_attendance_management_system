package com.example.attendance.service;

import com.example.attendance.dto.ConversationDTO;
import com.example.attendance.dto.MessageAttachmentDTO;
import com.example.attendance.dto.MessageDTO;
import com.example.attendance.dto.SendMessageRequest;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Dịch vụ quản lý chức năng nhắn tin trực tuyến giữa Sinh viên và Giảng viên trong phạm vi lớp học phần,
 * bao gồm khởi tạo hội thoại, truy vấn lịch sử tin nhắn, phát tán thời gian thực qua WebSocket STOMP
 * và gửi thông báo đẩy qua FCM.
 *
 * @author baodang96
 */
@Service
public class MessageService {

    // Đối tượng ghi log cho lớp MessageService nhằm theo dõi hoạt động gửi tin nhắn, WebSocket và thông báo đẩy
    private static final Logger log = LoggerFactory.getLogger(MessageService.class);

    // Repository thao tác dữ liệu bảng cuộc hội thoại (Conversation) trong cơ sở dữ liệu
    private final ConversationRepository conversationRepository;

    // Repository thao tác dữ liệu bảng tin nhắn (Message) trong cơ sở dữ liệu
    private final MessageRepository messageRepository;

    // Repository thao tác dữ liệu tệp đính kèm tin nhắn (MessageAttachment)
    private final MessageAttachmentRepository messageAttachmentRepository;

    // Dịch vụ lưu trữ tệp đính kèm trên AWS S3 và sinh Presigned GET URL
    private final S3StorageService s3StorageService;

    // Repository truy vấn thông tin người dùng (Sinh viên, Giảng viên, Quản trị viên)
    private final UserRepository userRepository;

    // Repository truy vấn thông tin lớp học phần (Course) và học kỳ liên quan
    private final CourseRepository courseRepository;

    // Repository kiểm tra trạng thái ghi danh của sinh viên vào lớp học phần
    private final StudentEnrollmentRepository studentEnrollmentRepository;

    // Dịch vụ gửi thông báo đẩy đến các thiết bị di động đã đăng ký của người nhận
    private final NotificationService notificationService;

    // Công cụ gửi bản tin thời gian thực qua giao thức WebSocket STOMP đến hàng đợi của người dùng
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Khởi tạo dịch vụ MessageService với đầy đủ các repository truy xuất dữ liệu,
     * dịch vụ thông báo đẩy và công cụ phát tin WebSocket.
     * Tác giả: baodang96
     *
     * @param conversationRepository      repository quản lý thực thể cuộc hội thoại
     * @param messageRepository           repository quản lý thực thể tin nhắn
     * @param userRepository              repository quản lý thực thể người dùng
     * @param courseRepository            repository quản lý thực thể lớp học phần
     * @param studentEnrollmentRepository repository kiểm tra danh sách sinh viên ghi danh trong lớp
     * @param notificationService         dịch vụ gửi thông báo đẩy đến thiết bị người dùng
     * @param messagingTemplate           mẫu gửi thông điệp WebSocket STOMP thời gian thực
     * @author baodang96
     */
    public MessageService(ConversationRepository conversationRepository,
                          MessageRepository messageRepository,
                          MessageAttachmentRepository messageAttachmentRepository,
                          S3StorageService s3StorageService,
                          UserRepository userRepository,
                          CourseRepository courseRepository,
                          StudentEnrollmentRepository studentEnrollmentRepository,
                          NotificationService notificationService,
                          SimpMessagingTemplate messagingTemplate) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.messageAttachmentRepository = messageAttachmentRepository;
        this.s3StorageService = s3StorageService;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.studentEnrollmentRepository = studentEnrollmentRepository;
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Lấy cuộc hội thoại hiện có hoặc tạo mới một cuộc hội thoại giữa Sinh viên và Giảng viên trong một lớp học phần.
     * Cách hoạt động:
     * 1. Truy vấn và xác thực sự tồn tại của lớp học phần (courseId), người dùng hiện tại (currentUserId) và đối phương (targetUserId).
     * 2. Chặn quyền nếu một trong hai bên có vai trò ADMIN (chỉ cho phép Sinh viên và Giảng viên nhắn tin).
     * 3. Kiểm tra ngày kết thúc học kỳ của lớp học phần; từ chối tạo hội thoại nếu học kỳ đã kết thúc.
     * 4. Phân định vai trò Sinh viên và Giảng viên, kiểm tra Giảng viên có đúng là người phụ trách lớp học phần đó không và Sinh viên có tên trong danh sách ghi danh của lớp hay không.
     * 5. Tìm cuộc hội thoại đã tồn tại theo courseId và studentId; nếu chưa có thì khởi tạo mới và lưu vào cơ sở dữ liệu.
     * Tác giả: baodang96
     *
     * @param courseId      mã định danh của lớp học phần diễn ra cuộc hội thoại
     * @param currentUserId mã định danh của người dùng đang thực hiện yêu cầu
     * @param targetUserId  mã định danh của người dùng đối phương cần nhắn tin
     * @return thực thể Conversation hiện có hoặc vừa được khởi tạo mới trong cơ sở dữ liệu
     * @author baodang96
     */
    @Transactional
    public Conversation getOrCreateConversation(Long courseId, Long currentUserId, Long targetUserId) {
        // Thực thể lớp học phần được truy vấn từ cơ sở dữ liệu theo mã courseId
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lớp học phần"));

        // Thực thể người dùng hiện tại đang yêu cầu mở hoặc tạo cuộc hội thoại
        User currentUser = userRepository.findById(currentUserId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng hiện tại"));

        // Thực thể người dùng đối phương được chọn để trao đổi tin nhắn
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

        // Biến lưu thực thể người dùng đóng vai trò Sinh viên trong cuộc hội thoại
        User student;
        // Biến lưu thực thể người dùng đóng vai trò Giảng viên phụ trách lớp trong cuộc hội thoại
        User lecturer;

        if (currentUser.getRole() == Role.STUDENT) {
            student = currentUser;
            lecturer = targetUser;

            if (course.getLecturer() == null || !course.getLecturer().getId().equals(lecturer.getId())) {
                throw new IllegalArgumentException("Người nhận không phải là Giảng viên phụ trách lớp học phần này");
            }

            // Cờ kiểm tra xem sinh viên hiện tại có nằm trong danh sách ghi danh của lớp học phần này hay không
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

            // Cờ kiểm tra xem sinh viên đối phương có nằm trong danh sách ghi danh của lớp học phần do giảng viên phụ trách hay không
            boolean isEnrolled = studentEnrollmentRepository.existsByCourseIdAndStudentId(courseId, student.getId());
            if (!isEnrolled) {
                throw new IllegalArgumentException("Sinh viên này không nằm trong danh sách lớp học phần của bạn");
            }
        } else {
            throw new IllegalArgumentException("Chỉ Sinh viên và Giảng viên mới có thể nhắn tin");
        }

        return conversationRepository.findByCourseIdAndStudentId(courseId, student.getId())
                .orElseGet(() -> {
                    // Đối tượng cuộc hội thoại mới được tạo khi chưa từng có hội thoại giữa sinh viên và giảng viên ở lớp này
                    Conversation newConv = new Conversation(course, student, lecturer);
                    return conversationRepository.save(newConv);
                });
    }

    /**
     * Lấy danh sách tất cả các cuộc hội thoại của một người dùng kèm tin nhắn mới nhất và số tin chưa đọc.
     * Cách hoạt động:
     * 1. Truy vấn toàn bộ danh sách Conversation mà người dùng (sinh viên hoặc giảng viên) tham gia.
     * 2. Với mỗi cuộc hội thoại, truy vấn tin nhắn gần nhất theo thời gian tạo giảm dần và đếm số lượng tin nhắn chưa đọc do đối phương gửi.
     * 3. Chuyển đổi từng cuộc hội thoại cùng thông tin tổng hợp sang đối tượng ConversationDTO và trả về danh sách kết quả.
     * Tác giả: baodang96
     *
     * @param userId mã định danh của người dùng cần lấy danh sách cuộc hội thoại
     * @return danh sách các đối tượng ConversationDTO hiển thị trên giao diện hộp thư
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<ConversationDTO> getConversationsForUser(Long userId) {
        List<Conversation> conversations = conversationRepository.findAllByUserId(userId);
        List<ConversationDTO> dtos = new ArrayList<>();

        Map<Long, Message> lastMessageByConvId = new HashMap<>();
        List<Long> lastMessageIds = new ArrayList<>();
        for (Conversation conv : conversations) {
            Message lastMsg = messageRepository.findFirstByConversationIdOrderByCreatedAtDesc(conv.getId()).orElse(null);
            if (lastMsg != null) {
                lastMessageByConvId.put(conv.getId(), lastMsg);
                lastMessageIds.add(lastMsg.getId());
            }
        }

        Map<Long, List<MessageAttachment>> attachmentsByMsgId = lastMessageIds.isEmpty()
                ? Collections.emptyMap()
                : messageAttachmentRepository.findByMessageIdInOrderByDisplayOrderAscIdAsc(lastMessageIds)
                        .stream()
                        .collect(Collectors.groupingBy(a -> a.getMessage().getId()));

        for (Conversation conv : conversations) {
            Message lastMsg = lastMessageByConvId.get(conv.getId());
            List<MessageAttachment> lastAttachments = lastMsg != null
                    ? attachmentsByMsgId.getOrDefault(lastMsg.getId(), Collections.emptyList())
                    : Collections.emptyList();
            long unread = messageRepository.countByConversationIdAndSenderIdNotAndIsReadFalse(conv.getId(), userId);
            dtos.add(ConversationDTO.from(conv, userId, lastMsg, lastAttachments, unread));
        }

        return dtos;
    }

    /**
     * Lấy toàn bộ lịch sử tin nhắn theo thứ tự thời gian tăng dần trong một cuộc hội thoại cụ thể.
     * Cách hoạt động:
     * 1. Tìm cuộc hội thoại theo conversationId; ném ngoại lệ nếu không tồn tại.
     * 2. Kiểm tra quyền truy cập: xác nhận currentUserId phải là Sinh viên hoặc Giảng viên thuộc cuộc hội thoại đó.
     * 3. Truy vấn danh sách tin nhắn sắp xếp theo thời gian tạo từ cũ đến mới và ánh xạ sang danh sách MessageDTO.
     * Tác giả: baodang96
     *
     * @param conversationId mã định danh của cuộc hội thoại cần xem lịch sử tin nhắn
     * @param currentUserId  mã định danh của người dùng đang yêu cầu xem tin nhắn
     * @return danh sách các đối tượng MessageDTO biểu diễn lịch sử tin nhắn của cuộc hội thoại
     * @author baodang96
     */
    @Transactional(readOnly = true)
    public List<MessageDTO> getMessages(Long conversationId, Long currentUserId) {
        // Thực thể cuộc hội thoại cần truy xuất tin nhắn được tìm theo mã định danh
        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cuộc hội thoại"));

        // Kiểm tra quyền truy cập
        if (!conversation.getStudent().getId().equals(currentUserId) &&
            !conversation.getLecturer().getId().equals(currentUserId)) {
            throw new IllegalArgumentException("Bạn không có quyền truy cập cuộc hội thoại này");
        }

        List<Message> messages = messageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId);
        if (messages.isEmpty()) {
            return Collections.emptyList();
        }

        List<Long> messageIds = messages.stream().map(Message::getId).collect(Collectors.toList());
        Map<Long, List<MessageAttachment>> attachmentsByMsgId = messageAttachmentRepository
                .findByMessageIdInOrderByDisplayOrderAscIdAsc(messageIds)
                .stream()
                .collect(Collectors.groupingBy(a -> a.getMessage().getId()));

        return messages.stream()
                .map(msg -> toMessageDTO(msg, attachmentsByMsgId.getOrDefault(msg.getId(), Collections.emptyList())))
                .collect(Collectors.toList());
    }

    /**
     * Gửi tin nhắn kèm nhiều tệp đính kèm (Ảnh JPG/PNG/WebP <= 5MB, PDF <= 10MB, tối đa 5 tệp/tin nhắn).
     * Thực hiện kiểm tra toàn bộ tệp trước khi upload lên AWS S3, tự động rollback xóa S3 nếu lưu CSDL thất bại.
     */
    @Transactional
    public MessageDTO sendMessageWithAttachments(Long senderId,
                                                 Long conversationId,
                                                 Long courseId,
                                                 Long recipientId,
                                                 String content,
                                                 List<MultipartFile> files) {
        List<MultipartFile> validInputFiles = files == null
                ? Collections.emptyList()
                : files.stream().filter(Objects::nonNull).collect(Collectors.toList());

        if (validInputFiles.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn ít nhất một tệp đính kèm");
        }
        if (validInputFiles.size() > S3StorageService.MAX_FILES_PER_MESSAGE) {
            throw new IllegalArgumentException("Mỗi tin nhắn chỉ được gửi tối đa "
                    + S3StorageService.MAX_FILES_PER_MESSAGE + " tệp đính kèm");
        }

        Conversation conversation = resolveAndAuthorizeConversationForSend(senderId, conversationId, courseId, recipientId);

        User sender = userRepository.findById(senderId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người gửi"));

        // Kiểm tra toàn bộ tệp (dung lượng + Magic Bytes) trước khi upload lên S3
        List<S3StorageService.ValidatedAttachment> validatedList = new ArrayList<>();
        for (MultipartFile file : validInputFiles) {
            validatedList.add(s3StorageService.validateFile(file));
        }

        if (!s3StorageService.isEnabled()) {
            throw new IllegalStateException("Chức năng lưu trữ tệp AWS S3 chưa được cấu hình trên máy chủ");
        }

        List<String> uploadedKeys = new ArrayList<>();
        boolean syncRegistered = false;
        Message savedMessage;
        try {
            String trimmedContent = content != null ? content.trim() : "";
            Message message = new Message(conversation, sender, trimmedContent);
            message.setMessageType(resolveMessageType(validatedList));

            int order = 0;
            for (S3StorageService.ValidatedAttachment validated : validatedList) {
                String s3Key = s3StorageService.uploadChatAttachment(conversation.getId(), validated);
                uploadedKeys.add(s3Key);
                MessageAttachment attachment = new MessageAttachment(
                        message,
                        validated.type(),
                        s3Key,
                        validated.originalFileName(),
                        validated.contentType(),
                        validated.fileSize(),
                        order++
                );
                message.addAttachment(attachment);
            }

            savedMessage = messageRepository.save(message);
            conversation.setUpdatedAt(Instant.now());
            conversationRepository.save(conversation);

            MessageDTO dto = toMessageDTO(savedMessage, savedMessage.getAttachments());
            String previewText = ConversationDTO.buildLastMessagePreview(savedMessage, savedMessage.getAttachments());

            if (TransactionSynchronizationManager.isSynchronizationActive()) {
                final List<String> keysForCleanup = new ArrayList<>(uploadedKeys);
                final Long committedConversationId = conversation.getId();
                final Long committedSenderId = sender.getId();
                final Long committedRecipientId = resolveRecipientId(conversation, committedSenderId);
                final String committedSenderName = sender.getName();
                final String committedCourseName = conversation.getCourse() != null && conversation.getCourse().getName() != null
                        ? conversation.getCourse().getName() : "";
                final Long committedMessageId = savedMessage.getId();
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        dispatchRealtimeAndPush(committedConversationId, committedSenderId, committedRecipientId,
                                committedSenderName, committedCourseName, committedMessageId, dto, previewText);
                    }

                    @Override
                    public void afterCompletion(int status) {
                        if (status != STATUS_COMMITTED) {
                            s3StorageService.deleteObjects(keysForCleanup);
                        }
                    }
                });
                syncRegistered = true;
            } else {
                dispatchRealtimeAndPush(conversation, sender, savedMessage, dto, previewText);
            }

            return dto;
        } catch (RuntimeException ex) {
            if (!syncRegistered) {
                s3StorageService.deleteObjects(uploadedKeys);
            }
            throw ex;
        }
    }

    /**
     * Làm mới cặp Presigned GET URL (viewUrl & downloadUrl) cho một tệp đính kèm khi URL cũ hết hạn.
     */
    @Transactional(readOnly = true)
    public Map<String, Object> refreshAttachmentUrls(Long attachmentId, Long currentUserId) {
        MessageAttachment attachment = messageAttachmentRepository.findByIdWithConversation(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tệp đính kèm"));

        Conversation conversation = attachment.getMessage().getConversation();
        if (!conversation.getStudent().getId().equals(currentUserId)
                && !conversation.getLecturer().getId().equals(currentUserId)) {
            throw new IllegalArgumentException("Bạn không có quyền truy cập tệp đính kèm này");
        }

        if (!s3StorageService.isEnabled()) {
            throw new IllegalStateException("Chức năng lưu trữ tệp AWS S3 chưa được cấu hình trên máy chủ");
        }

        String viewUrl = s3StorageService.generateViewUrl(attachment.getS3Key(), attachment.getContentType());
        String downloadUrl = s3StorageService.generateDownloadUrl(
                attachment.getS3Key(), attachment.getContentType(), attachment.getFileName());

        Map<String, Object> result = new HashMap<>();
        result.put("attachmentId", attachment.getId());
        result.put("viewUrl", viewUrl);
        result.put("downloadUrl", downloadUrl);
        return result;
    }

    private Conversation resolveAndAuthorizeConversationForSend(Long senderId,
                                                                Long conversationId,
                                                                Long courseId,
                                                                Long recipientId) {
        Conversation conversation;
        if (conversationId != null) {
            conversation = conversationRepository.findById(conversationId)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cuộc hội thoại"));

            if (!conversation.getStudent().getId().equals(senderId) &&
                !conversation.getLecturer().getId().equals(senderId)) {
                throw new IllegalArgumentException("Bạn không tham gia cuộc hội thoại này");
            }
        } else if (courseId != null && recipientId != null) {
            conversation = getOrCreateConversation(courseId, senderId, recipientId);
        } else {
            throw new IllegalArgumentException("Cần cung cấp conversationId hoặc courseId và recipientId");
        }

        if (conversation.getCourse() != null && conversation.getCourse().getSemester() != null
                && conversation.getCourse().getSemester().getEndDate() != null
                && java.time.LocalDate.now().isAfter(conversation.getCourse().getSemester().getEndDate())) {
            throw new IllegalArgumentException("Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không thể gửi tin nhắn mới");
        }
        return conversation;
    }

    private MessageType resolveMessageType(List<S3StorageService.ValidatedAttachment> validatedList) {
        boolean hasImage = validatedList.stream().anyMatch(v -> v.type() == AttachmentType.IMAGE);
        boolean hasPdf = validatedList.stream().anyMatch(v -> v.type() == AttachmentType.PDF);
        if (hasImage && hasPdf) {
            return MessageType.MIXED;
        }
        return hasPdf ? MessageType.PDF : MessageType.IMAGE;
    }

    private MessageDTO toMessageDTO(Message message, List<MessageAttachment> attachments) {
        List<MessageAttachmentDTO> attachmentDTOs = new ArrayList<>();
        if (attachments != null && !attachments.isEmpty()) {
            for (MessageAttachment att : attachments) {
                String viewUrl = s3StorageService.generateViewUrl(att.getS3Key(), att.getContentType());
                String downloadUrl = s3StorageService.generateDownloadUrl(
                        att.getS3Key(), att.getContentType(), att.getFileName());
                attachmentDTOs.add(new MessageAttachmentDTO(att, viewUrl, downloadUrl));
            }
        }
        return new MessageDTO(message, attachmentDTOs);
    }

    private void dispatchRealtimeAndPush(Conversation conversation,
                                         User sender,
                                         Message message,
                                         MessageDTO dto,
                                         String notificationBody) {
        Long conversationId = conversation.getId();
        Long senderId = sender.getId();
        Long recipientId = resolveRecipientId(conversation, senderId);
        String senderName = sender.getName();
        String courseName = conversation.getCourse() != null && conversation.getCourse().getName() != null
                ? conversation.getCourse().getName() : "";
        dispatchRealtimeAndPush(conversationId, senderId, recipientId, senderName, courseName, message.getId(), dto, notificationBody);
    }

    private void dispatchRealtimeAndPush(Long conversationId,
                                         Long senderId,
                                         Long recipientId,
                                         String senderName,
                                         String courseName,
                                         Long messageId,
                                         MessageDTO dto,
                                         String notificationBody) {
        try {
            messagingTemplate.convertAndSend("/queue/messages/" + recipientId, dto);
            messagingTemplate.convertAndSend("/queue/messages/" + senderId, dto);
            log.info("Broadcasted message {} via WebSocket to recipient {} and sender {}",
                    messageId, recipientId, senderId);
        } catch (Exception e) {
            log.warn("Failed to broadcast WebSocket message: {}", e.getMessage());
        }

        try {
            String safeSenderName = senderName != null ? senderName : "";
            String safeCourseName = courseName != null ? courseName : "";
            String notiTitle = safeCourseName.isBlank()
                    ? safeSenderName
                    : safeSenderName + " (" + safeCourseName + ")";
            Map<String, String> data = Map.of(
                    "type", "MESSAGE",
                    "conversationId", String.valueOf(conversationId),
                    "senderId", String.valueOf(senderId),
                    "senderName", safeSenderName,
                    "courseName", safeCourseName
            );
            notificationService.sendPushOnlyToUser(recipientId, notiTitle, notificationBody, data);
        } catch (Exception e) {
            log.warn("Failed to trigger push notification for message: {}", e.getMessage());
        }
    }

    private Long resolveRecipientId(Conversation conversation, Long senderId) {
        return conversation.getStudent().getId().equals(senderId)
                ? conversation.getLecturer().getId()
                : conversation.getStudent().getId();
    }

    private void scheduleRealtimeAndPush(Conversation conversation,
                                         User sender,
                                         Message message,
                                         MessageDTO dto,
                                         String notificationBody) {
        Long conversationId = conversation.getId();
        Long senderId = sender.getId();
        Long recipientId = resolveRecipientId(conversation, senderId);
        String senderName = sender.getName();
        String courseName = conversation.getCourse() != null && conversation.getCourse().getName() != null
                ? conversation.getCourse().getName() : "";
        Long messageId = message.getId();

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    dispatchRealtimeAndPush(conversationId, senderId, recipientId, senderName, courseName, messageId, dto, notificationBody);
                }
            });
        } else {
            dispatchRealtimeAndPush(conversationId, senderId, recipientId, senderName, courseName, messageId, dto, notificationBody);
        }
    }

    /**
     * Xử lý gửi tin nhắn mới trong cuộc hội thoại, đồng thời phát tán thời gian thực qua WebSocket và gửi thông báo đẩy.
     * Cách hoạt động:
     * 1. Xác định cuộc hội thoại dựa trên conversationId có sẵn (kèm kiểm tra tư cách thành viên) hoặc tự động lấy/tạo mới từ courseId và recipientId.
     * 2. Kiểm tra học kỳ của lớp học phần; chặn gửi tin nhắn mới nếu học kỳ đã kết thúc (chế độ chỉ xem).
     * 3. Truy vấn thông tin người gửi, khởi tạo thực thể Message với nội dung đã cắt khoảng trắng thừa, lưu tin nhắn và cập nhật thời điểm updatedAt cho cuộc hội thoại.
     * 4. Chuyển đổi tin nhắn sang MessageDTO và xác định người nhận còn lại trong cuộc hội thoại.
     * 5. Phát bản tin thời gian thực qua WebSocket STOMP tới hàng đợi riêng của cả người nhận và người gửi.
     * 6. Gửi thông báo đẩy (Push Notification) trực tiếp qua FCM tới thiết bị di động của người nhận mà không lưu vào bảng NotificationLog.
     * Tác giả: baodang96
     *
     * @param senderId mã định danh của người dùng gửi tin nhắn
     * @param request  đối tượng yêu cầu chứa nội dung tin nhắn và thông tin định danh hội thoại hoặc người nhận
     * @return đối tượng MessageDTO chứa thông tin chi tiết của tin nhắn vừa gửi thành công
     * @author baodang96
     */
    @Transactional
    public MessageDTO sendMessage(Long senderId, SendMessageRequest request) {
        // Biến lưu thực thể cuộc hội thoại sẽ nhận tin nhắn mới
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

        // Thực thể người dùng thực hiện gửi tin nhắn được truy vấn từ cơ sở dữ liệu
        User sender = userRepository.findById(senderId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người gửi"));

        // Thực thể tin nhắn mới khởi tạo gắn với cuộc hội thoại, người gửi và nội dung đã loại bỏ khoảng trắng hai đầu
        Message message = new Message(conversation, sender, request.getContent().trim());
        message = messageRepository.save(message);

        conversation.setUpdatedAt(Instant.now());
        conversationRepository.save(conversation);

        // Đối tượng DTO của tin nhắn vừa lưu dùng để trả về API và phát qua WebSocket
        MessageDTO dto = new MessageDTO(message);

        // Phát bản tin thời gian thực qua WebSocket STOMP và thông báo đẩy sau khi transaction đã commit
        scheduleRealtimeAndPush(conversation, sender, message, dto, message.getContent());

        return dto;
    }

    /**
     * Đánh dấu toàn bộ các tin nhắn chưa đọc của đối phương trong một cuộc hội thoại thành trạng thái đã đọc.
     * Cách hoạt động:
     * Gọi trực tiếp phương thức cập nhật hàng loạt markAllAsRead của MessageRepository dựa trên mã cuộc hội thoại
     * và mã người đang đọc tin nhắn.
     * Tác giả: baodang96
     *
     * @param conversationId mã định danh của cuộc hội thoại cần đánh dấu đã đọc
     * @param readerId       mã định danh của người dùng vừa mở và đọc cuộc hội thoại
     * @author baodang96
     */
    @Transactional
    public void markMessagesAsRead(Long conversationId, Long readerId) {
        messageRepository.markAllAsRead(conversationId, readerId);
    }
}
