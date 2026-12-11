package com.example.attendance.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

/**
 * Cấu hình khởi tạo AWS S3Client và S3Presigner khi app.s3.enabled=true.
 * Hỗ trợ xác thực bằng Static Credentials (AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)
 * hoặc DefaultCredentialsProvider (IAM Role trên EC2).
 */
@Configuration
public class S3Config {

    private static final Logger log = LoggerFactory.getLogger(S3Config.class);

    @Value("${app.s3.region:ap-southeast-1}")
    private String region;

    @Value("${app.s3.access-key:}")
    private String accessKey;

    @Value("${app.s3.secret-key:}")
    private String secretKey;

    private AwsCredentialsProvider resolveCredentialsProvider() {
        if (accessKey != null && !accessKey.isBlank() && secretKey != null && !secretKey.isBlank()) {
            log.info("AWS S3: Sử dụng StaticCredentialsProvider cho region {}", region);
            return StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey.trim(), secretKey.trim()));
        }
        log.info("AWS S3: Sử dụng DefaultCredentialsProvider (EC2 IAM Role / Environment) cho region {}", region);
        return DefaultCredentialsProvider.create();
    }

    @Bean
    @ConditionalOnProperty(name = "app.s3.enabled", havingValue = "true")
    public S3Client s3Client() {
        return S3Client.builder()
                .region(Region.of(region.trim()))
                .credentialsProvider(resolveCredentialsProvider())
                .build();
    }

    @Bean
    @ConditionalOnProperty(name = "app.s3.enabled", havingValue = "true")
    public S3Presigner s3Presigner() {
        return S3Presigner.builder()
                .region(Region.of(region.trim()))
                .credentialsProvider(resolveCredentialsProvider())
                .build();
    }
}
