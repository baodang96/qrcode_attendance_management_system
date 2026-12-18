package com.example.attendance.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.Key;
import java.util.Date;

/**
 * Thành phần tiện ích phụ trách khởi tạo (ký phát), giải mã trích xuất thông tin và kiểm tra tính hợp lệ của JSON Web Token (JWT).
 *
 * @author baodang96
 */
@Component
public class JwtTokenProvider {

    // Khóa mật mã đối xứng HMAC-SHA dùng để ký số và xác minh chữ ký của mọi chuỗi JWT
    private final Key key;
    // Khoảng thời gian sống (hiệu lực) của mỗi Access Token tính theo đơn vị mili-giây (mặc định 30 phút = 1800000 ms)
    private final long expirationMs;
    // Khoảng thời gian sống (hiệu lực) của mỗi Refresh Token tính theo đơn vị mili-giây (mặc định 7 ngày = 604800000 ms)
    private final long refreshExpirationMs;

    /**
     * Constructor 2 tham số tương thích ngược (dùng refreshExpirationMs mặc định 7 ngày).
     */
    public JwtTokenProvider(String secret, long expirationMs) {
        this(secret, expirationMs, 604_800_000L);
    }

    /**
     * Hàm khởi tạo JwtTokenProvider, đọc chuỗi khóa bí mật và thời hạn Access Token / Refresh Token từ cấu hình ứng dụng.
     * Chuyển đổi mảng byte của chuỗi secret thành đối tượng khóa HMAC-SHA chuẩn thông qua Keys.hmacShaKeyFor.
     *
     * @param secret              Chuỗi bí mật cấu hình tại thuộc tính app.jwt.secret
     * @param expirationMs        Thời gian hiệu lực của Access Token (mili-giây), mặc định 1800000 (30 phút)
     * @param refreshExpirationMs Thời gian hiệu lực của Refresh Token (mili-giây), mặc định 604800000 (7 ngày)
     * @author baodang96
     */
    @Autowired
    public JwtTokenProvider(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:1800000}") long expirationMs,
            @Value("${app.jwt.refresh-expiration-ms:604800000}") long refreshExpirationMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
        this.expirationMs = expirationMs;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public long getRefreshExpirationMs() {
        return refreshExpirationMs;
    }

    /**
     * Sinh mới một chuỗi JWT đã ký số cho người dùng sau khi xác thực đăng nhập thành công.
     * Xác định mốc thời gian phát hành hiện tại và mốc thời gian hết hạn (cộng thêm expirationMs),
     * gắn userId vào trường subject, đính kèm thêm các claim phụ (email, role), ký bằng thuật toán HS256 và nén thành chuỗi gọn.
     *
     * @param userId Mã định danh duy nhất của người dùng (lưu vào trường sub của JWT)
     * @param email  Địa chỉ email của người dùng (lưu vào claim "email")
     * @param role   Tên vai trò phân quyền của người dùng, ví dụ ADMIN/LECTURER/STUDENT (lưu vào claim "role")
     * @return Chuỗi JWT hoàn chỉnh dùng để trả về cho phía client lưu trữ
     * @author baodang96
     */
    public String generateToken(String userId, String email, String role) {
        // Thời điểm hiện tại lúc bắt đầu khởi tạo và phát hành JWT token
        Date now = new Date();
        // Thời điểm hết hạn của JWT token tính bằng thời điểm phát hành cộng với thời gian hiệu lực cấu hình
        Date expiryDate = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                .setSubject(userId)
                .claim("email", email)
                .claim("role", role)
                .setIssuedAt(now)
                .setExpiration(expiryDate)
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    /**
     * Giải mã chuỗi JWT và trích xuất mã định danh người dùng (userId) nằm ở trường Subject.
     * Sử dụng khóa bí mật nội bộ để xác thực chữ ký JWS, phân tích phần thân payload (Claims) và trả về giá trị subject.
     *
     * @param token Chuỗi JWT hợp lệ cần trích xuất mã người dùng
     * @return Chuỗi mã định danh người dùng (userId) lưu bên trong token
     * @author baodang96
     */
    public String getUserIdFromToken(String token) {
        // Tập hợp các thông tin xác nhận (payload claims) giải mã được từ phần thân của JWT
        Claims claims = Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
        return claims.getSubject();
    }

    /**
     * Giải mã chuỗi JWT và trích xuất tên vai trò (role) của người dùng từ claim tùy chỉnh "role".
     * Xác minh chữ ký token bằng khóa bí mật, đọc tập Claims từ phần thân và ép kiểu giá trị thuộc tính "role" sang String.
     *
     * @param token Chuỗi JWT hợp lệ cần đọc thông tin vai trò
     * @return Chuỗi tên vai trò của người dùng được nhúng trong token
     * @author baodang96
     */
    public String getRoleFromToken(String token) {
        // Tập hợp các thông tin xác nhận (payload claims) giải mã được từ phần thân của JWT
        Claims claims = Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
        return (String) claims.get("role");
    }

    /**
     * Kiểm tra tính toàn vẹn chữ ký, định dạng cấu trúc và thời hạn hiệu lực của một chuỗi JWT.
     * Thử phân tích chuỗi JWS với khóa ký nội bộ; nếu không phát sinh bất kỳ ngoại lệ nào thì trả về true,
     * nếu token sai chữ ký, hết hạn, rỗng hoặc sai cấu trúc (ném JwtException / IllegalArgumentException) thì trả về false.
     *
     * @param token Chuỗi JWT cần kiểm tra tính hợp lệ
     * @return true nếu token hoàn toàn hợp lệ và còn hạn sử dụng, false trong các trường hợp ngược lại
     * @author baodang96
     */
    public boolean validateToken(String token) {
        try {
            Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
