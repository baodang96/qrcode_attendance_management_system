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

/**
 * Lớp cấu hình tích hợp Google Firebase Admin SDK cho hệ thống Backend.
 * Phục vụ việc khởi tạo kết nối tới dịch vụ Firebase Cloud Messaging (FCM) để
 * gửi thông báo đẩy.
 *
 * @author baodang96
 */
@Configuration
public class FirebaseConfig {

    // Đối tượng ghi log dùng để theo dõi trạng thái nạp chứng chỉ và khởi tạo
    // FirebaseApp
    private static final Logger log = LoggerFactory.getLogger(FirebaseConfig.class);

    // Đường dẫn tới tệp JSON chứa khóa tài khoản dịch vụ (Service Account) của
    // Firebase, mặc định là firebase-service-account.json
    @Value("${app.firebase.credentials-path:firebase-service-account.json}")
    private String credentialsPath;

    // Mã định danh dự án Firebase (Project ID) đọc từ cấu hình ứng dụng, có thể để
    // trống nếu lấy mặc định từ tệp chứng chỉ
    @Value("${app.firebase.project-id:}")
    private String projectId;

    /**
     * Khởi tạo và đăng ký Bean FirebaseApp vào Spring IoC Container.
     * Cách hoạt động:
     * 1. Kiểm tra nếu FirebaseApp đã được khởi tạo trước đó trong JVM thì trả về
     * ngay thể hiện (instance) hiện hữu.
     * 2. Lần lượt tìm và mở luồng đọc tệp chứng chỉ JSON từ Classpath, từ đường dẫn
     * hệ thống tệp tin, hoặc thư mục dự phòng src/main/resources/.
     * 3. Nếu không tìm thấy tệp chứng chỉ ở cả 3 nơi, ghi log cảnh báo và trả về
     * null để ứng dụng vẫn khởi chạy bình thường (tắt/giả lập gửi thông báo đẩy).
     * 4. Nếu nạp được chứng chỉ, thiết lập GoogleCredentials và Project ID (nếu có)
     * vào FirebaseOptions rồi gọi FirebaseApp.initializeApp.
     *
     * @return Đối tượng FirebaseApp đã khởi tạo thành công, hoặc null nếu thiếu tệp
     *         cấu hình/gặp lỗi khởi tạo
     * @author baodang96
     */
    @Bean
    public FirebaseApp firebaseApp() {
        if (!FirebaseApp.getApps().isEmpty()) {
            return FirebaseApp.getInstance();
        }

        try (InputStream serviceAccount = loadCredentialsStream(credentialsPath)) {
            if (serviceAccount == null) {
                log.warn(" Firebase service account file '{}' not found. Push notifications will be mocked/disabled.",
                        credentialsPath);
                return null;
            }

            // Bộ xây dựng tùy chọn cấu hình Firebase gắn kèm thông tin xác thực OAuth2 đọc
            // từ luồng tệp JSON
            FirebaseOptions.Builder optionsBuilder = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(serviceAccount));

            if (projectId != null && !projectId.isBlank()) {
                optionsBuilder.setProjectId(projectId);
            }

            // Thể hiện FirebaseApp chính thức sau khi khởi tạo thành công với các tùy chọn
            // cấu hình đã thiết lập
            FirebaseApp app = FirebaseApp.initializeApp(optionsBuilder.build());
            log.info("✅ FirebaseApp initialized successfully with project ID: {}", app.getOptions().getProjectId());
            return app;
        } catch (Exception e) {
            log.error("❌ Failed to initialize FirebaseApp: {}", e.getMessage(), e);
            return null;
        }
    }

    /**
     * Tải luồng dữ liệu chứng chỉ Firebase từ classpath hoặc hệ thống tệp,
     * đồng thời bỏ qua các đường dẫn là thư mục (thường gặp khi Docker mount tệp
     * chưa tồn tại)
     * để tự động chuyển sang nguồn dự phòng hợp lệ.
     */
    InputStream loadCredentialsStream(String configuredPath) {
        if (configuredPath != null && !configuredPath.isBlank()) {
            InputStream direct = tryOpenResourceOrFile(configuredPath);
            if (direct != null) {
                return direct;
            }

            String fileName = new File(configuredPath).getName();
            if (!fileName.isBlank() && !fileName.equals(configuredPath)) {
                InputStream byFileName = tryOpenResourceOrFile(fileName);
                if (byFileName != null) {
                    return byFileName;
                }
            }
        }

        if (!"firebase-service-account.json".equals(configuredPath)) {
            return tryOpenResourceOrFile("firebase-service-account.json");
        }
        return null;
    }

    private InputStream tryOpenResourceOrFile(String path) {
        // 1. Thử load từ File system (chỉ đọc nếu là file thực sự, tránh lỗi khi Docker
        // tạo directory mount)
        try {
            File file = new File(path);
            if (file.exists()) {
                if (file.isFile()) {
                    log.info("Loaded Firebase credentials from File: {}", file.getAbsolutePath());
                    return new FileInputStream(file);
                }
                if (file.isDirectory()) {
                    log.warn(
                            " Firebase credentials path '{}' is a directory, not a file (check Docker volume mount). Falling back to other locations.",
                            file.getAbsolutePath());
                }
            }
        } catch (Exception e) {
            log.debug("Failed to load Firebase credentials from file '{}': {}", path, e.getMessage());
        }

        // 2. Thử load từ ClassPathResource (đóng gói trong src/main/resources/)
        try {
            ClassPathResource resource = new ClassPathResource(path);
            if (resource.exists() && resource.isReadable()) {
                log.info("Loaded Firebase credentials from ClassPathResource: {}", path);
                return resource.getInputStream();
            }
        } catch (Exception e) {
            log.debug("Failed to load Firebase credentials from ClassPathResource '{}': {}", path, e.getMessage());
        }

        // 3. Thử tìm trong thư mục cục bộ src/main/resources/ khi chạy dev
        try {
            File fallbackFile = new File("src/main/resources/" + path);
            if (fallbackFile.exists() && fallbackFile.isFile()) {
                log.info("Loaded Firebase credentials from fallback: {}", fallbackFile.getAbsolutePath());
                return new FileInputStream(fallbackFile);
            }
        } catch (Exception e) {
            log.debug("Failed to load Firebase credentials from fallback '{}': {}", path, e.getMessage());
        }

        return null;
    }
}
