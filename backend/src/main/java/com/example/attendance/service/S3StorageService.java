package com.example.attendance.service;

import com.example.attendance.entity.AttachmentType;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

/**
 * Dịch vụ lưu trữ tệp đính kèm tin nhắn (Ảnh JPG/PNG/WebP và tài liệu PDF) trên AWS S3 (Private Bucket),
 * kiểm tra Magic Bytes chống giả mạo tệp và sinh Presigned GET URL cho xem trực tiếp & tải xuống.
 */
@Service
public class S3StorageService {

    private static final Logger log = LoggerFactory.getLogger(S3StorageService.class);

    public static final int MAX_FILES_PER_MESSAGE = 5;
    public static final long MAX_IMAGE_SIZE_BYTES = 5L * 1024 * 1024; // 5 MB
    public static final long MAX_PDF_SIZE_BYTES = 10L * 1024 * 1024;  // 10 MB

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final boolean enabled;
    private final String bucket;
    private final long presignedExpirationMinutes;

    public S3StorageService(
            ObjectProvider<S3Client> s3ClientProvider,
            ObjectProvider<S3Presigner> s3PresignerProvider,
            @Value("${app.s3.enabled:false}") boolean enabled,
            @Value("${app.s3.bucket:}") String bucket,
            @Value("${app.s3.presigned-expiration-minutes:60}") long presignedExpirationMinutes) {
        this.s3Client = s3ClientProvider.getIfAvailable();
        this.s3Presigner = s3PresignerProvider.getIfAvailable();
        this.enabled = enabled;
        this.bucket = bucket != null ? bucket.trim() : "";
        this.presignedExpirationMinutes = Math.max(1, presignedExpirationMinutes);
    }

    /**
     * Kết quả kiểm tra hợp lệ của một tệp trước khi đẩy lên AWS S3.
     */
    public record ValidatedAttachment(
            AttachmentType type,
            String originalFileName,
            String sanitizedKeySuffix,
            String contentType,
            long fileSize,
            byte[] bytes
    ) {}

    public boolean isEnabled() {
        return enabled && s3Client != null && s3Presigner != null && !bucket.isBlank();
    }

    /**
     * Kiểm tra tính hợp lệ của tệp dựa trên kích thước và Magic Bytes thực tế (không tin tưởng đuôi tệp).
     */
    public ValidatedAttachment validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Tệp đính kèm không được để trống");
        }

        long size = file.getSize();
        if (size > MAX_PDF_SIZE_BYTES) {
            throw new IllegalArgumentException("Tệp \"" + safeDisplayFileName(file.getOriginalFilename(), "file")
                    + "\" vượt quá giới hạn tối đa 10 MB");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new IllegalArgumentException("Không thể đọc nội dung tệp đính kèm: " + e.getMessage());
        }

        if (bytes.length == 0) {
            throw new IllegalArgumentException("Tệp đính kèm không có dữ liệu");
        }

        String detectedContentType = detectContentTypeByMagicBytes(bytes);
        if (detectedContentType == null) {
            throw new IllegalArgumentException(
                    "Định dạng tệp \"" + safeDisplayFileName(file.getOriginalFilename(), "file")
                            + "\" không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WebP) và tài liệu PDF hợp lệ");
        }

        AttachmentType type = "application/pdf".equals(detectedContentType)
                ? AttachmentType.PDF
                : AttachmentType.IMAGE;

        if (type == AttachmentType.IMAGE && bytes.length > MAX_IMAGE_SIZE_BYTES) {
            throw new IllegalArgumentException("Ảnh \"" + safeDisplayFileName(file.getOriginalFilename(), "image")
                    + "\" vượt quá giới hạn tối đa 5 MB");
        }
        if (type == AttachmentType.PDF && bytes.length > MAX_PDF_SIZE_BYTES) {
            throw new IllegalArgumentException("Tệp PDF \"" + safeDisplayFileName(file.getOriginalFilename(), "document.pdf")
                    + "\" vượt quá giới hạn tối đa 10 MB");
        }

        String defaultName = type == AttachmentType.PDF ? "document.pdf" : defaultImageName(detectedContentType);
        String displayName = safeDisplayFileName(file.getOriginalFilename(), defaultName);
        String sanitizedSuffix = sanitizeForS3Key(displayName, defaultName);

        return new ValidatedAttachment(type, displayName, sanitizedSuffix, detectedContentType, bytes.length, bytes);
    }

    /**
     * Tải tệp đã được kiểm tra lên AWS S3 dưới tiền tố chat/conv-{conversationId}/.
     */
    public String uploadChatAttachment(Long conversationId, ValidatedAttachment validated) {
        if (!isEnabled()) {
            throw new IllegalStateException("Chức năng lưu trữ tệp AWS S3 chưa được cấu hình trên máy chủ");
        }

        String key = String.format("chat/conv-%d/%s_%s",
                conversationId,
                UUID.randomUUID(),
                validated.sanitizedKeySuffix());

        PutObjectRequest putRequest = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(validated.contentType())
                .contentLength(validated.fileSize())
                .build();

        s3Client.putObject(putRequest, RequestBody.fromBytes(validated.bytes()));
        log.info("Uploaded chat attachment to S3: bucket={}, key={}, size={} bytes", bucket, key, validated.fileSize());
        return key;
    }

    /**
     * Sinh Presigned GET URL với Content-Disposition: inline để xem ảnh trực tiếp hoặc xem nhanh PDF.
     */
    public String generateViewUrl(String s3Key, String contentType) {
        if (!isEnabled() || s3Key == null || s3Key.isBlank()) {
            return null;
        }
        GetObjectRequest getRequest = GetObjectRequest.builder()
                .bucket(bucket)
                .key(s3Key)
                .responseContentType(contentType)
                .responseContentDisposition("inline")
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedExpirationMinutes))
                .getObjectRequest(getRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest).url().toString();
    }

    /**
     * Sinh Presigned GET URL với Content-Disposition: attachment (RFC 5987) để tải tệp về đúng tên gốc tiếng Việt.
     */
    public String generateDownloadUrl(String s3Key, String contentType, String originalFileName) {
        if (!isEnabled() || s3Key == null || s3Key.isBlank()) {
            return null;
        }
        String displayName = safeDisplayFileName(originalFileName, "attachment");
        String asciiFallback = sanitizeForS3Key(displayName, "attachment");
        String encodedUtf8 = URLEncoder.encode(displayName, StandardCharsets.UTF_8).replace("+", "%20");
        String contentDisposition = "attachment; filename=\"" + asciiFallback + "\"; filename*=UTF-8''" + encodedUtf8;

        GetObjectRequest getRequest = GetObjectRequest.builder()
                .bucket(bucket)
                .key(s3Key)
                .responseContentType(contentType)
                .responseContentDisposition(contentDisposition)
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedExpirationMinutes))
                .getObjectRequest(getRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest).url().toString();
    }

    /**
     * Xóa danh sách object trên S3 (dùng cho rollback khi lưu DB lỗi để tránh tệp rác).
     */
    public void deleteObjects(List<String> keys) {
        if (!isEnabled() || keys == null || keys.isEmpty()) {
            return;
        }
        for (String key : keys) {
            if (key == null || key.isBlank()) continue;
            try {
                s3Client.deleteObject(DeleteObjectRequest.builder()
                        .bucket(bucket)
                        .key(key)
                        .build());
                log.info("Rolled back S3 object: {}", key);
            } catch (Exception e) {
                log.warn("Failed to rollback S3 object {}: {}", key, e.getMessage());
            }
        }
    }

    /**
     * Nhận diện MIME type thực tế từ Magic Bytes đầu tệp.
     */
    public static String detectContentTypeByMagicBytes(byte[] bytes) {
        if (bytes == null || bytes.length < 4) {
            return null;
        }
        // PDF: %PDF- (25 50 44 46 2D)
        if (bytes.length >= 5
                && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44
                && bytes[3] == 0x46 && bytes[4] == 0x2D) {
            return "application/pdf";
        }
        // JPEG: FF D8 FF
        if ((bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
                && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A) {
            return "image/png";
        }
        // WebP: RIFF....WEBP
        if (bytes.length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    private static String defaultImageName(String contentType) {
        return switch (contentType) {
            case "image/png" -> "image.png";
            case "image/webp" -> "image.webp";
            default -> "image.jpg";
        };
    }

    /**
     * Làm sạch tên tệp gốc để hiển thị an toàn (loại bỏ đường dẫn thư mục và ký tự điều khiển).
     */
    public static String safeDisplayFileName(String rawName, String fallback) {
        if (rawName == null || rawName.isBlank()) {
            return fallback;
        }
        // Loại bỏ phần path nếu client gửi kèm C:\... hoặc /path/...
        String baseName = rawName.replace('\\', '/');
        int lastSlash = baseName.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseName = baseName.substring(lastSlash + 1);
        }
        baseName = baseName.replaceAll("[\\r\\n\\t\"<>|:*?]", "").trim();
        if (baseName.isEmpty() || baseName.equals(".") || baseName.equals("..")) {
            return fallback;
        }
        return baseName.length() > 200 ? baseName.substring(baseName.length() - 200) : baseName;
    }

    /**
     * Chuẩn hóa tên tệp thành ASCII an toàn dùng cho S3 Object Key và filename fallback.
     */
    public static String sanitizeForS3Key(String displayName, String fallback) {
        String normalized = Normalizer.normalize(displayName, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D');
        String cleaned = normalized.replaceAll("[^a-zA-Z0-9._-]", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_+|_+$", "");
        if (cleaned.isEmpty()) {
            return fallback;
        }
        return cleaned.length() > 120 ? cleaned.substring(cleaned.length() - 120) : cleaned;
    }
}
