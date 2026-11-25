package com.example.attendance.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Bộ chặn kênh tin nhắn WebSocket (ChannelInterceptor) đảm nhận xác thực người dùng bằng JWT ở tầng giao thức STOMP.
 * Kiểm tra gói tin lệnh CONNECT từ client để gán thông tin Principal đã xác thực vào phiên kết nối WebSocket.
 *
 * @author baodang96
 */
@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    // Đối tượng ghi log phục vụ theo dõi kết quả xác thực hoặc lỗi khi thiết lập kết nối WebSocket
    private static final Logger log = LoggerFactory.getLogger(WebSocketAuthInterceptor.class);

    // Thành phần kiểm tra tính hợp lệ và trích xuất định danh người dùng từ chuỗi JWT
    private final JwtTokenProvider tokenProvider;
    // Dịch vụ tải thông tin chi tiết người dùng và danh sách quyền từ cơ sở dữ liệu
    private final CustomUserDetailsService userDetailsService;

    /**
     * Hàm khởi tạo WebSocketAuthInterceptor với JwtTokenProvider và CustomUserDetailsService được tiêm từ Spring Container.
     *
     * @param tokenProvider      Đối tượng giải mã và xác thực JWT token
     * @param userDetailsService Dịch vụ truy vấn thông tin người dùng theo ID
     * @author baodang96
     */
    public WebSocketAuthInterceptor(JwtTokenProvider tokenProvider, CustomUserDetailsService userDetailsService) {
        this.tokenProvider = tokenProvider;
        this.userDetailsService = userDetailsService;
    }

    /**
     * Can thiệp xử lý trước khi một bản tin STOMP được đẩy vào kênh tin nhắn nội bộ.
     * Cách hoạt động:
     * 1. Bọc bản tin qua StompHeaderAccessor để kiểm tra loại lệnh STOMP; chỉ xử lý xác thực khi lệnh là CONNECT.
     * 2. Đọc chuỗi JWT từ native header "Authorization" (hoặc header dự phòng "token") và cắt bỏ tiền tố "Bearer " nếu có.
     * 3. Nếu token hợp lệ, trích xuất userId, tải UserDetails từ DB, tạo đối tượng UsernamePasswordAuthenticationToken
     *    và gắn vào phiên kết nối STOMP thông qua accessor.setUser(auth) để định tuyến tin nhắn cá nhân (/user/...).
     * 4. Trả về bản tin gốc để tiếp tục luồng chuyển phát trên kênh.
     *
     * @param message Bản tin STOMP đang được gửi từ client lên server
     * @param channel Kênh truyền nhận bản tin WebSocket tương ứng
     * @return Bản tin Message sau khi đã kiểm tra và đính kèm thông tin xác thực người dùng (nếu có)
     * @author baodang96
     */
    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        // Đối tượng truy cập và thao tác các thông tin tiêu đề (header) chuẩn STOMP của bản tin hiện tại
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            // Chuỗi token xác thực đọc từ native header "Authorization" hoặc "token" trong khung tin STOMP CONNECT
            String token = accessor.getFirstNativeHeader("Authorization");
            if (!StringUtils.hasText(token)) {
                token = accessor.getFirstNativeHeader("token");
            }

            if (StringUtils.hasText(token) && token.startsWith("Bearer ")) {
                token = token.substring(7);
            }

            if (StringUtils.hasText(token) && tokenProvider.validateToken(token)) {
                try {
                    // Mã định danh người dùng giải mã được từ chuỗi JWT hợp lệ
                    String userId = tokenProvider.getUserIdFromToken(token);
                    // Đối tượng chứa thông tin chi tiết và quyền hạn của người dùng tải từ cơ sở dữ liệu
                    UserDetails userDetails = userDetailsService.loadUserById(userId);

                    // Đối tượng xác thực đại diện cho người dùng kết nối WebSocket hiện tại
                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                    accessor.setUser(auth);
                    log.info("WebSocket user authenticated: userId={}", userId);
                } catch (Exception e) {
                    log.error("WebSocket auth error: {}", e.getMessage());
                }
            } else {
                log.warn("WebSocket CONNECT attempted without valid JWT token");
            }
        }

        return message;
    }
}
