package com.example.attendance.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;

@Configuration
public class FirebaseConfig {

    private static final Logger log = LoggerFactory.getLogger(FirebaseConfig.class);

    @Value("${app.firebase.credentials-path:firebase-service-account.json}")
    private String credentialsPath;

    @Value("${app.firebase.project-id:}")
    private String projectId;

    @Bean
    public FirebaseApp firebaseApp() {
        if (!FirebaseApp.getApps().isEmpty()) {
            return FirebaseApp.getInstance();
        }

        try {
            InputStream serviceAccount = null;

            // 1. Thử load từ ClassPathResource
            try {
                ClassPathResource resource = new ClassPathResource(credentialsPath);
                if (resource.exists()) {
                    serviceAccount = resource.getInputStream();
                    log.info("Loaded Firebase credentials from ClassPathResource: {}", credentialsPath);
                }
            } catch (Exception e) {
                // Ignore and try file system
            }

            // 2. Thử load từ File system (đường dẫn tương đối hoặc tuyệt đối)
            if (serviceAccount == null) {
                File file = new File(credentialsPath);
                if (file.exists()) {
                    serviceAccount = new FileInputStream(file);
                    log.info("Loaded Firebase credentials from File: {}", file.getAbsolutePath());
                } else {
                    // Thử tìm trong src/main/resources/
                    File fallbackFile = new File("src/main/resources/" + credentialsPath);
                    if (fallbackFile.exists()) {
                        serviceAccount = new FileInputStream(fallbackFile);
                        log.info("Loaded Firebase credentials from fallback: {}", fallbackFile.getAbsolutePath());
                    }
                }
            }

            if (serviceAccount == null) {
                log.warn("⚠️ Firebase service account file '{}' not found. Push notifications will be mocked/disabled.", credentialsPath);
                return null;
            }

            FirebaseOptions.Builder optionsBuilder = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(serviceAccount));

            if (projectId != null && !projectId.isBlank()) {
                optionsBuilder.setProjectId(projectId);
            }

            FirebaseApp app = FirebaseApp.initializeApp(optionsBuilder.build());
            log.info("✅ FirebaseApp initialized successfully with project ID: {}", app.getOptions().getProjectId());
            return app;
        } catch (Exception e) {
            log.error("❌ Failed to initialize FirebaseApp: {}", e.getMessage(), e);
            return null;
        }
    }
}
