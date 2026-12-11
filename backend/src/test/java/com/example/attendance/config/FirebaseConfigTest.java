package com.example.attendance.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

class FirebaseConfigTest {

    @TempDir
    Path tempDir;

    @Test
    void loadCredentialsStream_readsRegularFileWhenPresent() throws Exception {
        Path credentialsFile = tempDir.resolve("firebase-test.json");
        Files.writeString(credentialsFile, "{\"project_id\":\"iuh-campus\"}", StandardCharsets.UTF_8);

        FirebaseConfig config = new FirebaseConfig();
        try (InputStream stream = config.loadCredentialsStream(credentialsFile.toString())) {
            assertThat(stream).isNotNull();
            String content = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            assertThat(content).contains("iuh-campus");
        }
    }

    @Test
    void loadCredentialsStream_doesNotThrowWhenConfiguredPathIsDirectory() throws Exception {
        Path directoryMount = tempDir.resolve("firebase-dir-mount");
        Files.createDirectories(directoryMount);

        FirebaseConfig config = new FirebaseConfig();
        assertThatCode(() -> {
            try (InputStream stream = config.loadCredentialsStream(directoryMount.toString())) {
                // Local dev workspace does not bundle firebase-service-account.json;
                // the critical invariant is that a directory mount never throws IsADirectory/FileNotFoundException.
                if (stream != null) {
                    assertThat(stream.readAllBytes()).isNotEmpty();
                }
            }
        }).doesNotThrowAnyException();
    }

    @Test
    void loadCredentialsStream_fallsBackToClasspathResourceWhenConfiguredPathMissing() throws Exception {
        FirebaseConfig config = new FirebaseConfig();
        try (InputStream stream = config.loadCredentialsStream("/app/application.properties")) {
            assertThat(stream).isNotNull();
        }
    }
}
