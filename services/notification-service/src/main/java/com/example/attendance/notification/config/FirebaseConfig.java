package com.example.attendance.notification.config;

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
        try (InputStream serviceAccount = loadCredentialsStream(credentialsPath)) {
            if (serviceAccount == null) {
                log.warn("Firebase service account '{}' not found. FCM push will run in mock/disabled mode.", credentialsPath);
                return null;
            }
            FirebaseOptions.Builder optionsBuilder = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(serviceAccount));
            if (projectId != null && !projectId.isBlank()) {
                optionsBuilder.setProjectId(projectId);
            }
            FirebaseApp app = FirebaseApp.initializeApp(optionsBuilder.build());
            log.info("FirebaseApp initialized for project: {}", app.getOptions().getProjectId());
            return app;
        } catch (Exception e) {
            log.error("Failed to initialize FirebaseApp: {}", e.getMessage());
            return null;
        }
    }

    private InputStream loadCredentialsStream(String configuredPath) {
        if (configuredPath != null && !configuredPath.isBlank()) {
            try {
                File file = new File(configuredPath);
                if (file.exists() && file.isFile()) {
                    return new FileInputStream(file);
                }
            } catch (Exception ignored) {
            }
            try {
                ClassPathResource resource = new ClassPathResource(configuredPath);
                if (resource.exists() && resource.isReadable()) {
                    return resource.getInputStream();
                }
            } catch (Exception ignored) {
            }
        }
        return null;
    }
}
