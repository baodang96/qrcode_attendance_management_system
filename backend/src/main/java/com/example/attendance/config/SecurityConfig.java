package com.example.attendance.config;

import com.example.attendance.security.InternalApiKeyFilter;
import com.example.attendance.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Lớp cấu hình bảo mật trung tâm của Spring Security cho toàn bộ hệ thống REST API và WebSocket.
 * Thiết lập cơ chế xác thực phi trạng thái (Stateless JWT), phân quyền theo đường dẫn/vai trò và cấu hình CORS.
 *
 * @author baodang96
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    // Bộ lọc xác thực JWT tùy chỉnh chạy trước mỗi request để trích xuất và kiểm tra token người dùng
    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    // Bộ lọc bảo mật nội bộ bằng X-Internal-Api-Key cho /internal/**
    private final InternalApiKeyFilter internalApiKeyFilter;

    // Chuỗi cấu hình danh sách các nguồn (origins) được phép truy cập CORS nạp từ tệp application.properties
    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    /**
     * Hàm khởi tạo SecurityConfig với bộ lọc xác thực JWT và bộ lọc nội bộ được tiêm vào từ Spring Container.
     *
     * @param jwtAuthenticationFilter Bộ lọc kiểm tra JWT trên từng HTTP request
     * @param internalApiKeyFilter    Bộ lọc kiểm tra X-Internal-Api-Key trên các endpoint /internal/**
     * @author baodang96
     */
    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            InternalApiKeyFilter internalApiKeyFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.internalApiKeyFilter = internalApiKeyFilter;
    }

    /**
     * Thiết lập chuỗi bộ lọc bảo mật HTTP (SecurityFilterChain) xử lý mọi yêu cầu gửi tới Backend.
     * Cách hoạt động:
     * - Bật cấu hình CORS tùy chỉnh và vô hiệu hóa CSRF do hệ thống dùng REST API phi trạng thái với JWT.
     * - Đặt chính sách quản lý phiên là STATELESS (không lưu HttpSession trên máy chủ).
     * - Cho phép truy cập công khai tới các endpoint đăng nhập (/api/auth/**), WebSocket (/ws/**), H2 Console và preflight OPTIONS.
     * - Giới hạn các đường dẫn /api/admin/** chỉ dành riêng cho vai trò ADMIN, các request còn lại bắt buộc phải đăng nhập.
     * - Cho phép hiển thị frame cùng nguồn (phục vụ giao diện H2 Console) và chèn JwtAuthenticationFilter vào trước UsernamePasswordAuthenticationFilter.
     *
     * @param http Đối tượng cấu hình bảo mật HTTP của Spring Security
     * @return Chuỗi bộ lọc bảo mật SecurityFilterChain đã được xây dựng hoàn chỉnh
     * @throws Exception Ném ngoại lệ nếu quá trình xây dựng cấu hình HttpSecurity gặp lỗi
     * @author baodang96
     */
    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/ws/**").permitAll()
                .requestMatchers("/h2-console/**").permitAll()
                .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/internal/**").hasRole("INTERNAL")
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            )
            .headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()))
            .addFilterBefore(internalApiKeyFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

    return http.build();
  }

    /**
     * Khởi tạo nguồn cấu hình chính sách chia sẻ tài nguyên xuyên nguồn (CORS) cho phép Frontend/Mobile gọi API.
     * Cho phép mọi mẫu tên miền nguồn (*), các phương thức HTTP chuẩn (GET, POST, PUT, DELETE, OPTIONS),
     * toàn bộ header, hỗ trợ gửi thông tin xác thực (credentials) và lưu bộ nhớ đệm preflight trong 3600 giây.
     *
     * @return Đối tượng CorsConfigurationSource áp dụng cho toàn bộ đường dẫn "/**"
     * @author baodang96
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        // Đối tượng chứa chi tiết các quy tắc CORS (origin, method, header, credentials, thời gian cache preflight)
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(List.of("*"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        // Nguồn ánh xạ quy tắc CORS dựa trên mẫu đường dẫn URL của ứng dụng
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /**
     * Cung cấp Bean AuthenticationManager mặc định của Spring Security để xử lý nghiệp vụ xác thực đăng nhập.
     * Lấy AuthenticationManager từ AuthenticationConfiguration đã kết nối sẵn với CustomUserDetailsService và PasswordEncoder.
     *
     * @param config Đối tượng cấu hình xác thực nội bộ của Spring Security
     * @return Thể hiện AuthenticationManager dùng để xác thực thông tin đăng nhập của người dùng
     * @throws Exception Ném ngoại lệ nếu không thể lấy được AuthenticationManager
     * @author baodang96
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    /**
     * Cung cấp Bean mã hóa và kiểm tra mật khẩu sử dụng thuật toán băm một chiều BCrypt an toàn.
     *
     * @return Đối tượng BCryptPasswordEncoder dùng để mã hóa mật khẩu khi lưu DB và đối chiếu khi đăng nhập
     * @author baodang96
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
