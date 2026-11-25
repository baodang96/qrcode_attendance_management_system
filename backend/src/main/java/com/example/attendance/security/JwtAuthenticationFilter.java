package com.example.attendance.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Bộ lọc bảo mật thực thi đúng một lần trên mỗi HTTP request (kế thừa OncePerRequestFilter).
 * Có nhiệm vụ trích xuất chuỗi JWT từ header Authorization, kiểm tra tính hợp lệ và nạp thông tin người dùng vào SecurityContext.
 *
 * @author baodang96
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    // Thành phần tiện ích chuyên xử lý kiểm tra chữ ký, hạn sử dụng và giải mã dữ liệu từ JWT token
    private final JwtTokenProvider tokenProvider;
    // Dịch vụ truy vấn thông tin chi tiết người dùng và quyền hạn từ cơ sở dữ liệu theo userId
    private final CustomUserDetailsService userDetailsService;

    /**
     * Hàm khởi tạo JwtAuthenticationFilter với JwtTokenProvider và CustomUserDetailsService được tiêm từ Spring.
     *
     * @param tokenProvider      Đối tượng xác thực và trích xuất thông tin từ JWT
     * @param userDetailsService Dịch vụ tải thông tin người dùng cho Spring Security
     * @author baodang96
     */
    public JwtAuthenticationFilter(JwtTokenProvider tokenProvider, CustomUserDetailsService userDetailsService) {
        this.tokenProvider = tokenProvider;
        this.userDetailsService = userDetailsService;
    }

    /**
     * Xử lý chặn và kiểm tra xác thực JWT cho từng yêu cầu HTTP gửi vào hệ thống.
     * Cách hoạt động:
     * 1. Gọi hàm phụ trợ extractTokenFromRequest để lấy chuỗi Bearer token từ header Authorization.
     * 2. Nếu token tồn tại và hợp lệ (chữ ký đúng, chưa hết hạn), giải mã lấy userId và tải đối tượng UserDetails từ DB.
     * 3. Tạo đối tượng xác thực UsernamePasswordAuthenticationToken kèm danh sách quyền hạn và thông tin chi tiết request,
     *    sau đó lưu vào SecurityContextHolder; nếu xảy ra lỗi trong quá trình tải user thì xóa sạch SecurityContext.
     * 4. Chuyển tiếp cặp request/response sang bộ lọc tiếp theo trong FilterChain.
     *
     * @param request     Đối tượng yêu cầu HTTP đến từ phía client
     * @param response    Đối tượng phản hồi HTTP trả về cho client
     * @param filterChain Chuỗi các bộ lọc tiếp theo cần thực thi
     * @throws ServletException Ném ra nếu xảy ra lỗi tầng Servlet trong chuỗi lọc
     * @throws IOException      Ném ra nếu xảy ra lỗi đọc/ghi luồng dữ liệu mạng
     * @author baodang96
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        // Chuỗi JWT thuần (đã cắt bỏ tiền tố "Bearer ") được trích xuất từ HTTP request hiện tại
        String token = extractTokenFromRequest(request);

        if (StringUtils.hasText(token) && tokenProvider.validateToken(token)) {
            try {
                // Mã định danh người dùng giải mã được từ phần subject của JWT token
                String userId = tokenProvider.getUserIdFromToken(token);
                // Thông tin tài khoản và danh sách quyền của người dùng tải lên từ cơ sở dữ liệu
                UserDetails userDetails = userDetailsService.loadUserById(userId);

                // Đối tượng đại diện cho phiên xác thực hợp lệ của người dùng để đặt vào ngữ cảnh bảo mật Spring Security
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (Exception ex) {
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    /**
     * Trích xuất chuỗi JWT thuần túy từ tiêu đề (header) "Authorization" của yêu cầu HTTP.
     * Kiểm tra giá trị header có nội dung văn bản và bắt đầu bằng tiền tố chuẩn "Bearer " hay không;
     * nếu thỏa mãn thì cắt bỏ 7 ký tự đầu tiên ("Bearer ") để trả về chuỗi token, ngược lại trả về null.
     *
     * @param request Đối tượng HttpServletRequest cần đọc header Authorization
     * @return Chuỗi JWT thuần không chứa tiền tố "Bearer ", hoặc null nếu không có/sai định dạng
     * @author baodang96
     */
    private String extractTokenFromRequest(HttpServletRequest request) {
        // Giá trị nguyên bản của header Authorization gửi kèm trong HTTP request (ví dụ: "Bearer eyJhbGci...")
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
