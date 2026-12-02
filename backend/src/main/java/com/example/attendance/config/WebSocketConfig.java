package com.example.attendance.config;

import com.example.attendance.security.WebSocketAuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * Lớp cấu hình giao thức WebSocket kết hợp STOMP Message Broker cho hệ thống thông báo và cập nhật thời gian thực.
 * Định nghĩa các kênh truyền phát bản tin (broker), điểm kết nối (endpoint) và bộ chặn xác thực JWT cho kết nối WebSocket.
 *
 * @author baodang96
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    // Bộ chặn (interceptor) kiểm tra và xác thực chuỗi JWT trong gói tin STOMP CONNECT của client
    private final WebSocketAuthInterceptor webSocketAuthInterceptor;

    /**
     * Hàm khởi tạo WebSocketConfig và nhận đối tượng WebSocketAuthInterceptor từ Spring Container.
     *
     * @param webSocketAuthInterceptor Bộ chặn xác thực người dùng khi thiết lập phiên kết nối STOMP
     * @author baodang96
     */
    public WebSocketConfig(WebSocketAuthInterceptor webSocketAuthInterceptor) {
        this.webSocketAuthInterceptor = webSocketAuthInterceptor;
    }

    /**
     * Cấu hình bộ điều phối tin nhắn trung gian (Message Broker) và các tiền tố định tuyến đường dẫn STOMP.
     * Bật Simple Broker trên bộ nhớ cho kênh phát quảng bá chung (/topic) và kênh tin nhắn riêng (/queue),
     * đồng thời đặt tiền tố "/app" cho tin nhắn từ client gửi vào Controller và "/user" cho tin nhắn đích danh từng người dùng.
     *
     * @param config Đối tượng đăng ký và thiết lập cấu hình Message Broker
     * @author baodang96
     */
    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        // Topic cho broadcast (chung), Queue cho tin nhắn 1-1
        config.enableSimpleBroker("/topic", "/queue");
        // Prefix cho các message gửi từ client lên server
        config.setApplicationDestinationPrefixes("/app");
        // Prefix cho tin nhắn gửi riêng cho từng user
        config.setUserDestinationPrefix("/user");
    }

    /**
     * Đăng ký điểm cuối (endpoint) "/ws" để trình duyệt Web và ứng dụng di động bắt tay kết nối WebSocket STOMP.
     * Hỗ trợ đồng thời cả kết nối kèm cơ chế dự phòng SockJS cho trình duyệt Web lẫn kết nối WebSocket thuần cho Mobile/Native client,
     * cho phép kết nối xuyên nguồn từ mọi tên miền (*).
     *
     * @param registry Đối tượng đăng ký danh sách các STOMP endpoint
     * @author baodang96
     */
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // Cho Web client dùng SockJS fallback
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*")
                .withSockJS();

        // Cho Mobile / Native client kết nối trực tiếp qua standard WebSocket
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*");
    }

    /**
     * Cấu hình kênh nhận tin nhắn đầu vào từ phía client (Inbound Channel) bằng cách gắn bộ chặn xác thực WebSocketAuthInterceptor.
     * Mọi gói tin STOMP từ client gửi lên sẽ đi qua interceptor này để gán danh tính người dùng hợp lệ trước khi xử lý.
     *
     * @param registration Đối tượng đăng ký cấu hình cho kênh tin nhắn chiều đến từ client
     * @author baodang96
     */
    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(webSocketAuthInterceptor);
    }
}
