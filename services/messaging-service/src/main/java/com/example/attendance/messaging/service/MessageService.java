package com.example.attendance.messaging.service;

import com.example.attendance.common.dto.MessagingMetadataDtos.*;
import com.example.attendance.common.event.MessagingConstants;
import com.example.attendance.common.event.NotificationRequestedEvent;
import com.example.attendance.messaging.client.CoreMessagingClient;
import com.example.attendance.messaging.dto.*;
import com.example.attendance.messaging.entity.*;
import com.example.attendance.messaging.repository.ConversationRepository;
import com.example.attendance.messaging.repository.MessageAttachmentRepository;
import com.example.attendance.messaging.repository.MessageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MessageService {

    private static final Logger log = LoggerFactory.getLogger(MessageService.class);

    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final MessageAttachmentRepository attachmentRepository;
    private final CoreMessagingClient coreMessagingClient;
    private final S3StorageService s3StorageService;
    private final SimpMessagingTemplate messagingTemplate;
    private final RabbitTemplate rabbitTemplate;

    public MessageService(
            ConversationRepository conversationRepository,
            MessageRepository messageRepository,
            MessageAttachmentRepository attachmentRepository,
            CoreMessagingClient coreMessagingClient,
            S3StorageService s3StorageService,
            @Autowired(required = false) SimpMessagingTemplate messagingTemplate,
            @Autowired(required = false) RabbitTemplate rabbitTemplate) {
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.attachmentRepository = attachmentRepository;
        this.coreMessagingClient = coreMessagingClient;
        this.s3StorageService = s3StorageService;
        this.messagingTemplate = messagingTemplate;
        this.rabbitTemplate = rabbitTemplate;
    }

    @Transactional(readOnly = true)
    public List<ConversationDTO> getConversationsForUser(Long userId) {
        List<Conversation> conversations = conversationRepository.findByParticipantOrderByUpdatedAtDesc(userId);
        if (conversations.isEmpty()) return List.of();

        Set<Long> userIds = new HashSet<>();
        Set<Long> courseIds = new HashSet<>();
        for (Conversation c : conversations) {
            userIds.add(c.getStudentId());
            userIds.add(c.getLecturerId());
            courseIds.add(c.getCourseId());
        }
        MetadataBatchResponse meta = coreMessagingClient.fetchMetadata(userIds, courseIds);

        List<ConversationDTO> result = new ArrayList<>();
        for (Conversation conv : conversations) {
            ConversationDTO dto = new ConversationDTO();
            dto.setId(conv.getId());
            dto.setCourseId(conv.getCourseId());

            CourseSummary cs = meta.courses().get(conv.getCourseId());
            if (cs != null) {
                dto.setCourseName(cs.name());
                dto.setCourseCode(cs.code());
                dto.setSemesterId(cs.semesterId());
                dto.setSemesterName(cs.semesterName());
                dto.setIsSemesterActive(cs.semesterActive());
            }

            Long partnerId = conv.getStudentId().equals(userId) ? conv.getLecturerId() : conv.getStudentId();
            dto.setPartnerId(partnerId);
            UserSummary partner = meta.users().get(partnerId);
            if (partner != null) {
                dto.setPartnerName(partner.name());
                dto.setPartnerRole(partner.role());
                dto.setPartnerStudentCode(partner.studentCode());
            } else {
                dto.setPartnerName("Người dùng #" + partnerId);
                dto.setPartnerRole(conv.getStudentId().equals(userId) ? "LECTURER" : "STUDENT");
            }

            Message lastMsg = messageRepository.findTopByConversationIdOrderByCreatedAtDesc(conv.getId()).orElse(null);
            if (lastMsg != null) {
                String text = lastMsg.getContent() != null ? lastMsg.getContent().trim() : "";
                dto.setLastMessage(!text.isEmpty() ? text : "[Tệp đính kèm]");
                dto.setLastMessageTime(lastMsg.getCreatedAt());
            } else {
                dto.setLastMessageTime(conv.getUpdatedAt());
            }

            dto.setUnreadCount(messageRepository.countByConversationIdAndSenderIdNotAndIsReadFalse(conv.getId(), userId));
            result.add(dto);
        }
        return result;
    }

    @Transactional
    public Conversation getOrCreateConversation(Long courseId, Long currentUserId, Long targetUserId) {
        ConversationValidationResponse validation =
                coreMessagingClient.validateConversation(courseId, currentUserId, targetUserId);
        return conversationRepository.findByCourseIdAndStudentId(courseId, validation.studentId())
                .orElseGet(() -> conversationRepository.save(
                        new Conversation(courseId, validation.studentId(), validation.lecturerId())));
    }

    @Transactional(readOnly = true)
    public List<MessageDTO> getMessages(Long conversationId, Long userId) {
        Conversation conv = requireParticipant(conversationId, userId);
        List<Message> msgs = messageRepository.findByConversationIdOrderByCreatedAtAsc(conv.getId());
        if (msgs.isEmpty()) return List.of();

        Set<Long> senderIds = msgs.stream().map(Message::getSenderId).collect(Collectors.toSet());
        MetadataBatchResponse meta = coreMessagingClient.fetchMetadata(senderIds, List.of());

        List<Long> msgIds = msgs.stream().map(Message::getId).toList();
        Map<Long, List<MessageAttachment>> attachmentsByMsg = attachmentRepository
                .findByMessageIdInOrderByDisplayOrderAsc(msgIds)
                .stream()
                .collect(Collectors.groupingBy(a -> a.getMessage().getId()));

        return msgs.stream()
                .map(m -> toMessageDTO(m, meta.users().get(m.getSenderId()), attachmentsByMsg.getOrDefault(m.getId(), List.of())))
                .toList();
    }

    @Transactional
    public MessageDTO sendMessage(Long senderId, SendMessageRequest request) {
        Conversation conv;
        if (request.getConversationId() != null) {
            conv = requireParticipant(request.getConversationId(), senderId);
        } else if (request.getCourseId() != null && request.getRecipientId() != null) {
            conv = getOrCreateConversation(request.getCourseId(), senderId, request.getRecipientId());
        } else {
            throw new IllegalArgumentException("Thiếu thông tin cuộc hội thoại hoặc lớp học phần");
        }

        Message saved = messageRepository.save(new Message(conv, senderId, request.getContent().trim(), MessageType.TEXT));
        conv.setUpdatedAt(Instant.now());
        conversationRepository.save(conv);

        MetadataBatchResponse meta = coreMessagingClient.fetchMetadata(List.of(senderId), List.of(conv.getCourseId()));
        UserSummary sender = meta.users().get(senderId);
        MessageDTO dto = toMessageDTO(saved, sender, List.of());

        Long recipientId = conv.getStudentId().equals(senderId) ? conv.getLecturerId() : conv.getStudentId();
        deliverRealtimeAndPush(dto, senderId, recipientId, sender != null ? sender.name() : "Tin nhắn mới", conv.getId());
        return dto;
    }

    @Transactional
    public MessageDTO sendMessageWithAttachments(
            Long senderId, Long conversationId, Long courseId, Long recipientId,
            String content, List<MultipartFile> files) {
        if (files == null || files.isEmpty() || files.size() > 5) {
            throw new IllegalArgumentException("Số lượng tệp đính kèm phải từ 1 đến 5 tệp");
        }
        Conversation conv = conversationId != null
                ? requireParticipant(conversationId, senderId)
                : getOrCreateConversation(courseId, senderId, recipientId);

        boolean hasImage = false;
        boolean hasPdf = false;
        List<MessageAttachment> attachments = new ArrayList<>();
        int order = 0;

        Message msg = new Message(conv, senderId, content != null ? content.trim() : "", MessageType.MIXED);
        msg = messageRepository.save(msg);

        for (MultipartFile file : files) {
            String ct = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
            AttachmentType type = ct.startsWith("image/") ? AttachmentType.IMAGE : AttachmentType.PDF;
            if (type == AttachmentType.IMAGE) hasImage = true;
            else hasPdf = true;

            String s3Key = s3StorageService.uploadFile(conv.getId(), file);
            MessageAttachment att = new MessageAttachment();
            att.setMessage(msg);
            att.setAttachmentType(type);
            att.setS3Key(s3Key);
            att.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "attachment");
            att.setContentType(ct);
            att.setFileSize(file.getSize());
            att.setDisplayOrder(order++);
            attachments.add(attachmentRepository.save(att));
        }

        msg.setMessageType(hasImage && hasPdf ? MessageType.MIXED : (hasImage ? MessageType.IMAGE : MessageType.PDF));
        messageRepository.save(msg);

        conv.setUpdatedAt(Instant.now());
        conversationRepository.save(conv);

        MetadataBatchResponse meta = coreMessagingClient.fetchMetadata(List.of(senderId), List.of());
        UserSummary sender = meta.users().get(senderId);
        MessageDTO dto = toMessageDTO(msg, sender, attachments);

        Long targetId = conv.getStudentId().equals(senderId) ? conv.getLecturerId() : conv.getStudentId();
        deliverRealtimeAndPush(dto, senderId, targetId, sender != null ? sender.name() : "Tin nhắn mới", conv.getId());
        return dto;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> refreshAttachmentUrls(Long attachmentId, Long userId) {
        MessageAttachment att = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tệp đính kèm"));
        requireParticipant(att.getMessage().getConversation().getId(), userId);
        return Map.of(
                "attachmentId", att.getId(),
                "viewUrl", Optional.ofNullable(s3StorageService.generateViewUrl(att.getS3Key())).orElse(""),
                "downloadUrl", Optional.ofNullable(s3StorageService.generateDownloadUrl(att.getS3Key(), att.getFileName())).orElse("")
        );
    }

    @Transactional
    public void markMessagesAsRead(Long conversationId, Long userId) {
        requireParticipant(conversationId, userId);
        messageRepository.markAsReadByConversationAndNotSender(conversationId, userId);
    }

    private Conversation requireParticipant(Long conversationId, Long userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cuộc hội thoại"));
        if (!conv.getStudentId().equals(userId) && !conv.getLecturerId().equals(userId)) {
            throw new IllegalArgumentException("Bạn không có quyền truy cập cuộc hội thoại này");
        }
        return conv;
    }

    private MessageDTO toMessageDTO(Message m, UserSummary sender, List<MessageAttachment> attachments) {
        MessageDTO dto = new MessageDTO();
        dto.setId(m.getId());
        dto.setConversationId(m.getConversation().getId());
        dto.setSenderId(m.getSenderId());
        dto.setSenderName(sender != null ? sender.name() : "Người dùng #" + m.getSenderId());
        dto.setSenderRole(sender != null ? sender.role() : "STUDENT");
        dto.setContent(m.getContent() != null ? m.getContent() : "");
        dto.setMessageType(m.getMessageType().name());
        dto.setIsRead(m.getIsRead());
        dto.setCreatedAt(m.getCreatedAt());
        dto.setAttachments(attachments.stream()
                .map(a -> new MessageAttachmentDTO(
                        a,
                        s3StorageService.generateViewUrl(a.getS3Key()),
                        s3StorageService.generateDownloadUrl(a.getS3Key(), a.getFileName())))
                .toList());
        return dto;
    }

    private void deliverRealtimeAndPush(MessageDTO dto, Long senderId, Long recipientId, String senderName, Long convId) {
        if (messagingTemplate != null) {
            try {
                messagingTemplate.convertAndSendToUser(String.valueOf(recipientId), "/queue/messages", dto);
                messagingTemplate.convertAndSendToUser(String.valueOf(senderId), "/queue/messages", dto);
            } catch (Exception ex) {
                log.warn("WebSocket delivery error: {}", ex.getMessage());
            }
        }
        if (rabbitTemplate != null) {
            try {
                String preview = dto.getContent() != null && !dto.getContent().isBlank() ? dto.getContent() : "[Tệp đính kèm]";
                NotificationRequestedEvent pushEvent = new NotificationRequestedEvent(
                        UUID.randomUUID().toString(),
                        List.of(String.valueOf(recipientId)),
                        "MESSAGE",
                        "Tin nhắn mới từ " + senderName,
                        preview,
                        Map.of("conversationId", String.valueOf(convId), "senderId", String.valueOf(senderId)),
                        true,
                        Instant.now()
                );
                rabbitTemplate.convertAndSend(
                        MessagingConstants.EVENTS_EXCHANGE,
                        MessagingConstants.ROUTING_KEY_NOTIFICATION_SEND,
                        pushEvent);
            } catch (Exception ex) {
                log.warn("Failed to publish chat push event to RabbitMQ: {}", ex.getMessage());
            }
        }
    }
}
