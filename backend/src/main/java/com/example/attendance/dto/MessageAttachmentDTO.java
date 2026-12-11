package com.example.attendance.dto;

import com.example.attendance.entity.MessageAttachment;

/**
 * DTO thông tin tệp đính kèm trong tin nhắn, kèm cặp Presigned GET URL (xem trực tiếp và tải xuống).
 */
public class MessageAttachmentDTO {

    private Long id;
    private String type; // IMAGE | PDF
    private String fileName;
    private String contentType;
    private Long fileSize;
    private String viewUrl;
    private String downloadUrl;

    public MessageAttachmentDTO() {}

    public MessageAttachmentDTO(MessageAttachment attachment, String viewUrl, String downloadUrl) {
        this.id = attachment.getId();
        this.type = attachment.getAttachmentType() != null ? attachment.getAttachmentType().name() : null;
        this.fileName = attachment.getFileName();
        this.contentType = attachment.getContentType();
        this.fileSize = attachment.getFileSize();
        this.viewUrl = viewUrl;
        this.downloadUrl = downloadUrl;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }

    public Long getFileSize() { return fileSize; }
    public void setFileSize(Long fileSize) { this.fileSize = fileSize; }

    public String getViewUrl() { return viewUrl; }
    public void setViewUrl(String viewUrl) { this.viewUrl = viewUrl; }

    public String getDownloadUrl() { return downloadUrl; }
    public void setDownloadUrl(String downloadUrl) { this.downloadUrl = downloadUrl; }
}
