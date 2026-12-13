package com.example.attendance.messaging.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.time.Duration;
import java.util.UUID;

@Service
public class S3StorageService {

    private static final Logger log = LoggerFactory.getLogger(S3StorageService.class);

    private final boolean enabled;
    private final String bucket;
    private final long presignedExpirationMinutes;
    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    public S3StorageService(
            @Value("${app.s3.enabled:false}") boolean enabled,
            @Value("${app.s3.bucket:}") String bucket,
            @Value("${app.s3.region:ap-southeast-1}") String region,
            @Value("${app.s3.access-key:}") String accessKey,
            @Value("${app.s3.secret-key:}") String secretKey,
            @Value("${app.s3.presigned-expiration-minutes:60}") long presignedExpirationMinutes) {
        this.enabled = enabled && bucket != null && !bucket.isBlank();
        this.bucket = bucket != null ? bucket.trim() : "";
        this.presignedExpirationMinutes = presignedExpirationMinutes;

        if (this.enabled) {
            AwsCredentialsProvider credentialsProvider;
            if (accessKey != null && !accessKey.isBlank() && secretKey != null && !secretKey.isBlank()) {
                log.info("S3StorageService using StaticCredentialsProvider for bucket '{}' in region '{}'", this.bucket, region);
                credentialsProvider = StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(accessKey.trim(), secretKey.trim()));
            } else {
                log.info("S3StorageService using DefaultCredentialsProvider (EC2 IAM Role) for bucket '{}' in region '{}'", this.bucket, region);
                credentialsProvider = DefaultCredentialsProvider.create();
            }
            Region awsRegion = Region.of(region.trim());
            this.s3Client = S3Client.builder()
                    .region(awsRegion)
                    .credentialsProvider(credentialsProvider)
                    .build();
            this.s3Presigner = S3Presigner.builder()
                    .region(awsRegion)
                    .credentialsProvider(credentialsProvider)
                    .build();
        } else {
            this.s3Client = null;
            this.s3Presigner = null;
            log.info("S3StorageService disabled (AWS_S3_ENABLED=false or bucket missing)");
        }
    }

    public boolean isEnabled() {
        return enabled;
    }

    public String uploadFile(Long conversationId, MultipartFile file) {
        if (!enabled) {
            throw new IllegalStateException("Chức năng gửi tệp đính kèm S3 chưa được cấu hình trên hệ thống");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename().replaceAll("[^a-zA-Z0-9._-]", "_") : "file";
        String key = "chat/" + conversationId + "/" + UUID.randomUUID() + "_" + original;
        try {
            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucket)
                            .key(key)
                            .contentType(file.getContentType())
                            .build(),
                    RequestBody.fromBytes(file.getBytes()));
            return key;
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể tải tệp lên S3: " + ex.getMessage(), ex);
        }
    }

    public String generateViewUrl(String s3Key) {
        if (!enabled || s3Key == null) return null;
        GetObjectRequest req = GetObjectRequest.builder().bucket(bucket).key(s3Key).build();
        return s3Presigner.presignGetObject(GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedExpirationMinutes))
                .getObjectRequest(req)
                .build()).url().toString();
    }

    public String generateDownloadUrl(String s3Key, String fileName) {
        if (!enabled || s3Key == null) return null;
        GetObjectRequest req = GetObjectRequest.builder()
                .bucket(bucket)
                .key(s3Key)
                .responseContentDisposition("attachment; filename=\"" + (fileName != null ? fileName : "download") + "\"")
                .build();
        return s3Presigner.presignGetObject(GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedExpirationMinutes))
                .getObjectRequest(req)
                .build()).url().toString();
    }
}
