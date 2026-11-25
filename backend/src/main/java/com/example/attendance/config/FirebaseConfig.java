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
 * Phục vụ việc khởi tạo kết nối tới dịch vụ Firebase Cloud Messaging (FCM) để gửi thông báo đẩy.
 *
 * @author baodang96
 */
@Configuration
public class FirebaseConfig {

    // Đối tượng ghi log dùng để theo dõi trạng thái nạp chứng chỉ và khởi tạo FirebaseApp
    private static final Logger log = LoggerFactory.getLogger(FirebaseConfig.class);

    // Đường dẫn tới tệp JSON chứa khóa tài khoản dịch vụ (Service Account) của Firebase, mặc định là firebase-service-account.json
    @Value("${app.firebase.credentials-path:firebase-service-account.json}")
    private String credentialsPath;

    // Mã định danh dự án Firebase (Project ID) đọc từ cấu hình ứng dụng, có thể để trống nếu lấy mặc định từ tệp chứng chỉ
    @Value("${app.firebase.project-id:}")
    private String projectId;

    /**
     * Khởi tạo và đăng ký Bean FirebaseApp vào Spring IoC Container.
     * Cách hoạt động:
     * 1. Kiểm tra nếu FirebaseApp đã được khởi tạo trước đó trong JVM thì trả về ngay thể hiện (instance) hiện hữu.
     * 2. Lần lượt tìm và mở luồng đọc tệp chứng chỉ JSON từ Classpath, từ đường dẫn hệ thống tệp tin, hoặc thư mục dự phòng src/main/resources/.
     * 3. Nếu không tìm thấy tệp chứng chỉ ở cả 3 nơi, ghi log cảnh báo và trả về null để ứng dụng vẫn khởi chạy bình thường (tắt/giả lập gửi thông báo đẩy).
     * 4. Nếu nạp được chứng chỉ, thiết lập GoogleCredentials và Project ID (nếu có) vào FirebaseOptions rồi gọi FirebaseApp.initializeApp.
     *
     * @return Đối tượng FirebaseApp đã khởi tạo thành công, hoặc null nếu thiếu tệp cấu hình/gặp lỗi khởi tạo
     * @author baodang96
     */
    @Bean
    public FirebaseApp firebaseApp() {
        if (!FirebaseApp.getApps().isEmpty()) {
            return FirebaseApp.getInstance();
        }

        try {
            // Luồng dữ liệu đầu vào chứa nội dung tệp JSON chứng chỉ tài khoản dịch vụ Firebase
            InputStream serviceAccount = null;

            // 1. Thử load từ ClassPathResource
            try {
                // Đối tượng đại diện cho tài nguyên tệp chứng chỉ nằm trong classpath của ứng dụng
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
                // Đối tượng tệp trỏ trực tiếp tới đường dẫn cấu hình trên hệ thống tệp của máy chủ
                File file = new File(credentialsPath);
                if (file.exists()) {
                    serviceAccount = new FileInputStream(file);
                    log.info("Loaded Firebase credentials from File: {}", file.getAbsolutePath());
                } else {
                    // Thử tìm trong src/main/resources/
                    // Đối tượng tệp dự phòng tìm trực tiếp bên trong thư mục mã nguồn src/main/resources/ khi chạy cục bộ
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

            // Bộ xây dựng tùy chọn cấu hình Firebase gắn kèm thông tin xác thực OAuth2 đọc từ luồng tệp JSON
            FirebaseOptions.Builder optionsBuilder = FirebaseOptions.builder()
                    .setCredentials(GoogleCredentials.fromStream(serviceAccount));

            if (projectId != null && !projectId.isBlank()) {
                optionsBuilder.setProjectId(projectId);
            }

            // Thể hiện FirebaseApp chính thức sau khi khởi tạo thành công với các tùy chọn cấu hình đã thiết lập
            FirebaseApp app = FirebaseApp.initializeApp(optionsBuilder.build());
            log.info("✅ FirebaseApp initialized successfully with project ID: {}", app.getOptions().getProjectId());
            return app;
        } catch (Exception e) {
            log.error("❌ Failed to initialize FirebaseApp: {}", e.getMessage(), e);
            return null;
        }
    }
}
