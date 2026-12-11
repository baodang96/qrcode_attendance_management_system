package com.example.attendance.service;

import com.example.attendance.entity.AttachmentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mock.web.MockMultipartFile;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class S3StorageServiceTest {

    private S3StorageService disabledService;

    private static <T> ObjectProvider<T> emptyProvider() {
        return new ObjectProvider<>() {
            @Override public T getObject() throws BeansException { return null; }
            @Override public T getObject(Object... args) throws BeansException { return null; }
            @Override public T getIfAvailable() throws BeansException { return null; }
            @Override public T getIfUnique() throws BeansException { return null; }
        };
    }

    @BeforeEach
    void setUp() {
        disabledService = new S3StorageService(emptyProvider(), emptyProvider(), false, "", 60);
    }

    @Test
    void validateFile_acceptsValidPdfMagicBytes() {
        byte[] pdfBytes = "%PDF-1.7\n%sample pdf content".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile file = new MockMultipartFile(
                "files", "Đơn xin nghỉ học.pdf", "application/pdf", pdfBytes);

        S3StorageService.ValidatedAttachment result = disabledService.validateFile(file);

        assertThat(result.type()).isEqualTo(AttachmentType.PDF);
        assertThat(result.contentType()).isEqualTo("application/pdf");
        assertThat(result.originalFileName()).isEqualTo("Đơn xin nghỉ học.pdf");
        assertThat(result.sanitizedKeySuffix()).isEqualTo("Don_xin_nghi_hoc.pdf");
        assertThat(result.fileSize()).isEqualTo(pdfBytes.length);
    }

    @Test
    void validateFile_acceptsValidJpegPngAndWebpMagicBytes() {
        byte[] jpeg = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        byte[] png = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00};
        byte[] webp = new byte[]{'R', 'I', 'F', 'F', 0x00, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 0x00};

        assertThat(disabledService.validateFile(new MockMultipartFile("files", "a.jpg", "image/jpeg", jpeg)).contentType())
                .isEqualTo("image/jpeg");
        assertThat(disabledService.validateFile(new MockMultipartFile("files", "b.png", "image/png", png)).contentType())
                .isEqualTo("image/png");
        assertThat(disabledService.validateFile(new MockMultipartFile("files", "c.webp", "image/webp", webp)).contentType())
                .isEqualTo("image/webp");
    }

    @Test
    void validateFile_rejectsSpoofedExecutableRenamedAsPdf() {
        byte[] fakeExe = new byte[]{'M', 'Z', (byte) 0x90, 0x00, 0x03, 0x00, 0x00, 0x00};
        MockMultipartFile file = new MockMultipartFile(
                "files", "malware.pdf", "application/pdf", fakeExe);

        assertThatThrownBy(() -> disabledService.validateFile(file))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được hỗ trợ");
    }

    @Test
    void validateFile_rejectsImageLargerThan5Mb() {
        byte[] oversizedJpeg = new byte[(int) S3StorageService.MAX_IMAGE_SIZE_BYTES + 1];
        oversizedJpeg[0] = (byte) 0xFF;
        oversizedJpeg[1] = (byte) 0xD8;
        oversizedJpeg[2] = (byte) 0xFF;
        MockMultipartFile file = new MockMultipartFile("files", "big.jpg", "image/jpeg", oversizedJpeg);

        assertThatThrownBy(() -> disabledService.validateFile(file))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("5 MB");
    }

    @Test
    void validateFile_rejectsPdfLargerThan10Mb() {
        byte[] oversizedPdf = new byte[(int) S3StorageService.MAX_PDF_SIZE_BYTES + 1];
        oversizedPdf[0] = '%';
        oversizedPdf[1] = 'P';
        oversizedPdf[2] = 'D';
        oversizedPdf[3] = 'F';
        oversizedPdf[4] = '-';
        MockMultipartFile file = new MockMultipartFile("files", "big.pdf", "application/pdf", oversizedPdf);

        assertThatThrownBy(() -> disabledService.validateFile(file))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("10 MB");
    }

    @Test
    void safeDisplayFileName_stripsPathTraversal() {
        assertThat(S3StorageService.safeDisplayFileName("../../etc/passwd.pdf", "fallback.pdf"))
                .isEqualTo("passwd.pdf");
        assertThat(S3StorageService.safeDisplayFileName("C:\\Users\\test\\bao-cao.pdf", "fallback.pdf"))
                .isEqualTo("bao-cao.pdf");
    }

    @Test
    void uploadChatAttachment_throwsIllegalStateWhenS3Disabled() {
        byte[] pdfBytes = "%PDF-1.7\nok".getBytes(StandardCharsets.US_ASCII);
        S3StorageService.ValidatedAttachment validated = disabledService.validateFile(
                new MockMultipartFile("files", "ok.pdf", "application/pdf", pdfBytes));

        assertThat(disabledService.isEnabled()).isFalse();
        assertThatThrownBy(() -> disabledService.uploadChatAttachment(1L, validated))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("AWS S3");
    }
}
