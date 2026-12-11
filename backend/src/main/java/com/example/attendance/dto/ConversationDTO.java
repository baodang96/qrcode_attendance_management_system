package com.example.attendance.dto;

import com.example.attendance.entity.AttachmentType;
import com.example.attendance.entity.Conversation;
import com.example.attendance.entity.Message;
import com.example.attendance.entity.MessageAttachment;
import com.example.attendance.entity.User;

import java.time.Instant;
import java.util.Collections;
import java.util.List;

/**
 * DTO biểu diễn thông tin tóm tắt của một cuộc hội thoại nhắn tin giữa sinh viên và giảng viên theo lớp học phần.
 * Tác giả: baodang96
 * @author baodang96
 */
public class ConversationDTO {
    // Biến lưu mã định danh duy nhất (ID) của cuộc hội thoại
    private Long id;
    // Biến lưu mã định danh (ID) của lớp học phần gắn với cuộc hội thoại
    private Long courseId;
    // Biến lưu tên của lớp học phần gắn với cuộc hội thoại
    private String courseName;
    // Biến lưu mã lớp học phần (ví dụ: mã học phần hiển thị) gắn với cuộc hội thoại
    private String courseCode;

    // Thông tin học kỳ
    // Biến lưu mã định danh (ID) của học kỳ chứa lớp học phần
    private Long semesterId;
    // Biến lưu tên học kỳ (ví dụ: HK1 2026-2027) của lớp học phần
    private String semesterName;
    // Biến cờ cho biết học kỳ hiện tại còn đang hoạt động (chưa quá ngày kết thúc) hay không, mặc định là true
    private Boolean isSemesterActive = true;

    // Thông tin người đối thoại (partner)
    // Biến lưu mã định danh tài khoản của người đối thoại phía bên kia với người dùng hiện tại
    private Long partnerId;
    // Biến lưu họ và tên của người đối thoại phía bên kia
    private String partnerName;
    // Biến lưu vai trò của người đối thoại (ví dụ: LECTURER hoặc STUDENT)
    private String partnerRole;
    // Biến lưu mã số sinh viên của người đối thoại (nếu người đối thoại là sinh viên)
    private String partnerStudentCode;

    // Biến lưu nội dung văn bản của tin nhắn gần nhất trong cuộc hội thoại để hiển thị xem trước
    private String lastMessage;
    // Biến lưu mốc thời gian gửi của tin nhắn gần nhất (hoặc thời gian cập nhật cuộc hội thoại nếu chưa có tin nhắn)
    private Instant lastMessageTime;
    // Biến lưu số lượng tin nhắn chưa đọc của người dùng hiện tại trong cuộc hội thoại này
    private long unreadCount;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ khởi tạo đối tượng ConversationDTO và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public ConversationDTO() {}

    /**
     * Phương thức tĩnh chuyển đổi thực thể Conversation cùng dữ liệu tin nhắn cuối và số tin chưa đọc sang ConversationDTO.
     * Hoạt động: Nhận vào thực thể cuộc hội thoại (conv), ID người dùng đang đăng nhập (currentUserId), tin nhắn mới nhất (lastMsg) và số tin nhắn chưa đọc (unreadCount); khởi tạo DTO, gán thông tin lớp học phần và kiểm tra ngày kết thúc học kỳ so với ngày hiện tại để xác định trạng thái hoạt động của học kỳ; đối chiếu currentUserId với ID sinh viên để suy ra người đối thoại (partner là giảng viên hoặc sinh viên) và trích xuất thông tin cá nhân; gán nội dung/thời gian tin nhắn cuối cùng và số lượng tin chưa đọc, sau đó trả về đối tượng ConversationDTO hoàn chỉnh.
     * Tác giả: baodang96
     * @author baodang96
     */
    public static ConversationDTO from(Conversation conv, Long currentUserId, Message lastMsg, long unreadCount) {
        return from(conv, currentUserId, lastMsg, Collections.emptyList(), unreadCount);
    }

    public static ConversationDTO from(Conversation conv,
                                       Long currentUserId,
                                       Message lastMsg,
                                       List<MessageAttachment> lastMsgAttachments,
                                       long unreadCount) {
        // Biến cục bộ lưu đối tượng DTO kết quả sẽ được gán dữ liệu và trả về sau khi ánh xạ
        ConversationDTO dto = new ConversationDTO();
        dto.setId(conv.getId());

        if (conv.getCourse() != null) {
            dto.setCourseId(conv.getCourse().getId());
            dto.setCourseName(conv.getCourse().getName());
            dto.setCourseCode(conv.getCourse().getCode());

            if (conv.getCourse().getSemester() != null) {
                // Biến cục bộ lưu thực thể học kỳ của lớp học phần để trích xuất thông tin và kiểm tra hạn kết thúc
                com.example.attendance.entity.Semester sem = conv.getCourse().getSemester();
                dto.setSemesterId(sem.getId());
                dto.setSemesterName(sem.getName());
                // Biến cục bộ lưu ngày hiện tại của hệ thống dùng để so sánh với ngày kết thúc học kỳ
                java.time.LocalDate today = java.time.LocalDate.now();
                // Biến cục bộ xác định học kỳ còn hiệu lực hay không (còn hiệu lực nếu chưa có ngày kết thúc hoặc hôm nay chưa vượt quá ngày kết thúc)
                boolean active = sem.getEndDate() == null || !today.isAfter(sem.getEndDate());
                dto.setIsSemesterActive(active);
            } else {
                dto.setIsSemesterActive(true);
            }
        }

        // Xác định ai là partner đối diện
        // Biến cục bộ lưu thực thể người dùng đối diện trong cuộc trò chuyện (nếu người xem hiện tại là sinh viên thì đối phương là giảng viên và ngược lại)
        User partner = conv.getStudent().getId().equals(currentUserId) ? conv.getLecturer() : conv.getStudent();
        if (partner != null) {
            dto.setPartnerId(partner.getId());
            dto.setPartnerName(partner.getName());
            dto.setPartnerRole(partner.getRole().name());
            dto.setPartnerStudentCode(partner.getStudentCode());
        }

        if (lastMsg != null) {
            dto.setLastMessage(buildLastMessagePreview(lastMsg, lastMsgAttachments));
            dto.setLastMessageTime(lastMsg.getCreatedAt());
        } else {
            dto.setLastMessageTime(conv.getUpdatedAt());
        }

        dto.setUnreadCount(unreadCount);
        return dto;
    }

    /**
     * Phương thức lấy mã định danh của cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị id kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh cho cuộc hội thoại.
     * Hoạt động: Nhận tham số id kiểu Long và gán vào thuộc tính id của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy mã định danh lớp học phần gắn với cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị courseId kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getCourseId() { return courseId; }

    /**
     * Phương thức thiết lập mã định danh lớp học phần cho cuộc hội thoại.
     * Hoạt động: Nhận tham số courseId kiểu Long và gán vào thuộc tính courseId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseId(Long courseId) { this.courseId = courseId; }

    /**
     * Phương thức lấy tên lớp học phần gắn với cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên lớp học phần lưu trong thuộc tính courseName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getCourseName() { return courseName; }

    /**
     * Phương thức thiết lập tên lớp học phần cho cuộc hội thoại.
     * Hoạt động: Nhận tham số courseName kiểu String và gán vào thuộc tính courseName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseName(String courseName) { this.courseName = courseName; }

    /**
     * Phương thức lấy mã lớp học phần gắn với cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã lớp học phần lưu trong thuộc tính courseCode.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getCourseCode() { return courseCode; }

    /**
     * Phương thức thiết lập mã lớp học phần cho cuộc hội thoại.
     * Hoạt động: Nhận tham số courseCode kiểu String và gán vào thuộc tính courseCode của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    /**
     * Phương thức lấy mã định danh học kỳ của lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị semesterId kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getSemesterId() { return semesterId; }

    /**
     * Phương thức thiết lập mã định danh học kỳ của lớp học phần.
     * Hoạt động: Nhận tham số semesterId kiểu Long và gán vào thuộc tính semesterId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSemesterId(Long semesterId) { this.semesterId = semesterId; }

    /**
     * Phương thức lấy tên học kỳ của lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên học kỳ lưu trong thuộc tính semesterName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSemesterName() { return semesterName; }

    /**
     * Phương thức thiết lập tên học kỳ của lớp học phần.
     * Hoạt động: Nhận tham số semesterName kiểu String và gán vào thuộc tính semesterName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSemesterName(String semesterName) { this.semesterName = semesterName; }

    /**
     * Phương thức kiểm tra học kỳ của cuộc hội thoại có còn đang hoạt động hay không.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính isSemesterActive.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getIsSemesterActive() { return isSemesterActive; }

    /**
     * Phương thức thiết lập trạng thái hoạt động cho học kỳ của cuộc hội thoại.
     * Hoạt động: Nhận tham số isSemesterActive kiểu Boolean và gán vào thuộc tính isSemesterActive của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setIsSemesterActive(Boolean isSemesterActive) { this.isSemesterActive = isSemesterActive; }

    /**
     * Phương thức lấy mã định danh của người đối thoại phía bên kia.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị partnerId kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getPartnerId() { return partnerId; }

    /**
     * Phương thức thiết lập mã định danh cho người đối thoại phía bên kia.
     * Hoạt động: Nhận tham số partnerId kiểu Long và gán vào thuộc tính partnerId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setPartnerId(Long partnerId) { this.partnerId = partnerId; }

    /**
     * Phương thức lấy họ và tên của người đối thoại phía bên kia.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi họ tên lưu trong thuộc tính partnerName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getPartnerName() { return partnerName; }

    /**
     * Phương thức thiết lập họ và tên cho người đối thoại phía bên kia.
     * Hoạt động: Nhận tham số partnerName kiểu String và gán vào thuộc tính partnerName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setPartnerName(String partnerName) { this.partnerName = partnerName; }

    /**
     * Phương thức lấy vai trò của người đối thoại phía bên kia.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi vai trò lưu trong thuộc tính partnerRole.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getPartnerRole() { return partnerRole; }

    /**
     * Phương thức thiết lập vai trò cho người đối thoại phía bên kia.
     * Hoạt động: Nhận tham số partnerRole kiểu String và gán vào thuộc tính partnerRole của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setPartnerRole(String partnerRole) { this.partnerRole = partnerRole; }

    /**
     * Phương thức lấy mã số sinh viên của người đối thoại (nếu là sinh viên).
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã sinh viên lưu trong thuộc tính partnerStudentCode.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getPartnerStudentCode() { return partnerStudentCode; }

    /**
     * Phương thức thiết lập mã số sinh viên cho người đối thoại.
     * Hoạt động: Nhận tham số partnerStudentCode kiểu String và gán vào thuộc tính partnerStudentCode của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setPartnerStudentCode(String partnerStudentCode) { this.partnerStudentCode = partnerStudentCode; }

    /**
     * Phương thức lấy nội dung tin nhắn cuối cùng trong cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi nội dung tin nhắn lưu trong thuộc tính lastMessage.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getLastMessage() { return lastMessage; }

    /**
     * Phương thức thiết lập nội dung tin nhắn cuối cùng trong cuộc hội thoại.
     * Hoạt động: Nhận tham số lastMessage kiểu String và gán vào thuộc tính lastMessage của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLastMessage(String lastMessage) { this.lastMessage = lastMessage; }

    /**
     * Phương thức lấy thời điểm của tin nhắn cuối cùng (hoặc cập nhật cuối cùng) trong cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về đối tượng Instant lưu trong thuộc tính lastMessageTime.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getLastMessageTime() { return lastMessageTime; }

    /**
     * Phương thức thiết lập thời điểm của tin nhắn cuối cùng trong cuộc hội thoại.
     * Hoạt động: Nhận tham số lastMessageTime kiểu Instant và gán vào thuộc tính lastMessageTime của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLastMessageTime(Instant lastMessageTime) { this.lastMessageTime = lastMessageTime; }

    /**
     * Phương thức lấy số lượng tin nhắn chưa đọc của cuộc hội thoại.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị số nguyên kiểu long lưu trong thuộc tính unreadCount.
     * Tác giả: baodang96
     * @author baodang96
     */
    public long getUnreadCount() { return unreadCount; }

    /**
     * Phương thức thiết lập số lượng tin nhắn chưa đọc của cuộc hội thoại.
     * Hoạt động: Nhận tham số unreadCount kiểu long và gán vào thuộc tính unreadCount của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUnreadCount(long unreadCount) { this.unreadCount = unreadCount; }

    public static String buildLastMessagePreview(Message lastMsg, List<MessageAttachment> attachments) {
        if (lastMsg == null) return null;
        String text = lastMsg.getContent() != null ? lastMsg.getContent().trim() : "";
        if (!text.isEmpty()) {
            return text;
        }
        if (attachments == null || attachments.isEmpty()) {
            return switch (lastMsg.getMessageType()) {
                case IMAGE -> "[Hình ảnh]";
                case PDF -> "[Tệp PDF]";
                case MIXED -> "[Tệp đính kèm]";
                default -> "";
            };
        }
        long imageCount = attachments.stream()
                .filter(a -> a.getAttachmentType() == AttachmentType.IMAGE)
                .count();
        long pdfCount = attachments.stream()
                .filter(a -> a.getAttachmentType() == AttachmentType.PDF)
                .count();

        if (imageCount > 0 && pdfCount > 0) {
            return String.format("[%d ảnh, %d PDF]", imageCount, pdfCount);
        }
        if (imageCount == 1) {
            return "[Hình ảnh]";
        }
        if (imageCount > 1) {
            return String.format("[%d hình ảnh]", imageCount);
        }
        if (pdfCount == 1) {
            String firstPdfName = attachments.stream()
                    .filter(a -> a.getAttachmentType() == AttachmentType.PDF)
                    .map(MessageAttachment::getFileName)
                    .findFirst()
                    .orElse("tài liệu.pdf");
            return "[PDF] " + firstPdfName;
        }
        if (pdfCount > 1) {
            return String.format("[%d tệp PDF]", pdfCount);
        }
        return "[Tệp đính kèm]";
    }
}
