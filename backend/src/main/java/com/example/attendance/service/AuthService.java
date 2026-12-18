package com.example.attendance.service;

import com.example.attendance.dto.LoginRequest;
import com.example.attendance.dto.LoginResponse;
import com.example.attendance.entity.Department;
import com.example.attendance.entity.RefreshToken;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.RefreshTokenRepository;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.security.JwtTokenProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.CredentialsExpiredException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

/**
 * Dịch vụ xử lý xác thực đăng nhập, kiểm tra trạng thái tài khoản, cấp phát JWT Access Token + Refresh Token
 * và đăng ký tài khoản người dùng mới.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    // Repository truy vấn và lưu trữ thông tin người dùng (User) trong cơ sở dữ liệu
    private final UserRepository userRepository;
    // Bộ mã hóa mật khẩu dùng để băm mật khẩu khi đăng ký và đối chiếu mật khẩu khi đăng nhập
    private final PasswordEncoder passwordEncoder;
    // Bộ cung cấp JWT dùng để sinh chuỗi token xác thực phiên đăng nhập cho người dùng
    private final JwtTokenProvider jwtTokenProvider;
    // Repository lưu trữ và thu hồi Refresh Token trong cơ sở dữ liệu (tùy chọn để tương thích test cũ)
    private final RefreshTokenRepository refreshTokenRepository;

    /**
     * Constructor 3 tham số tương thích ngược với các unit test hiện có.
     */
    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider) {
        this(userRepository, passwordEncoder, jwtTokenProvider, null);
    }

    /**
     * Khởi tạo AuthService với các thành phần truy xuất dữ liệu người dùng, mã hóa mật khẩu, JWT và Refresh Token.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Autowired
    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider,
                       @Autowired(required = false) RefreshTokenRepository refreshTokenRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    /**
     * Xác thực thông tin đăng nhập của người dùng và tạo phản hồi chứa Access Token (30 phút) + Refresh Token (7 ngày).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Transactional
    public LoginResponse login(LoginRequest request) {
        // Thực thể người dùng được tìm thấy trong cơ sở dữ liệu theo địa chỉ email đăng nhập
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        if (Boolean.FALSE.equals(user.getStatus())) {
            throw new org.springframework.security.authentication.DisabledException("Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin");
        }

        // Chuỗi JWT Access Token xác thực được khởi tạo từ ID, email và tên vai trò của người dùng
        String accessToken = jwtTokenProvider.generateToken(
                user.getId() != null ? user.getId().toString() : "",
                user.getEmail(),
                user.getRole().name()
        );
        String refreshToken = issueRefreshToken(user);

        return buildLoginResponse(user, accessToken, refreshToken);
    }

    /**
     * Làm mới Access Token bằng Refresh Token hợp lệ (xoay vòng Refresh Token mới, thu hồi Refresh Token cũ).
     */
    @Transactional
    public LoginResponse refreshToken(String rawRefreshToken) {
        if (refreshTokenRepository == null || rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new CredentialsExpiredException("Refresh token không hợp lệ hoặc đã hết hạn, vui lòng đăng nhập lại");
        }

        RefreshToken storedToken = refreshTokenRepository.findByToken(rawRefreshToken.trim())
                .orElseThrow(() -> new CredentialsExpiredException("Refresh token không tồn tại hoặc đã hết hạn, vui lòng đăng nhập lại"));

        if (Boolean.TRUE.equals(storedToken.getRevoked()) || !storedToken.getExpiresAt().isAfter(Instant.now())) {
            storedToken.setRevoked(true);
            refreshTokenRepository.save(storedToken);
            throw new CredentialsExpiredException("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại");
        }

        User user = storedToken.getUser();
        if (user == null || Boolean.FALSE.equals(user.getStatus())) {
            storedToken.setRevoked(true);
            refreshTokenRepository.save(storedToken);
            throw new org.springframework.security.authentication.DisabledException("Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin");
        }

        // Thu hồi refresh token cũ (token rotation) và cấp cặp access token + refresh token mới
        storedToken.setRevoked(true);
        refreshTokenRepository.save(storedToken);

        String newAccessToken = jwtTokenProvider.generateToken(
                user.getId() != null ? user.getId().toString() : "",
                user.getEmail(),
                user.getRole().name()
        );
        String newRefreshToken = issueRefreshToken(user);

        return buildLoginResponse(user, newAccessToken, newRefreshToken);
    }

    /**
     * Thu hồi Refresh Token khi người dùng đăng xuất.
     */
    @Transactional
    public void logout(String rawRefreshToken, Long authenticatedUserId) {
        if (refreshTokenRepository == null) {
            return;
        }
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            refreshTokenRepository.findByToken(rawRefreshToken.trim()).ifPresent(rt -> {
                rt.setRevoked(true);
                refreshTokenRepository.save(rt);
            });
            return;
        }
        if (authenticatedUserId != null) {
            refreshTokenRepository.revokeAllActiveByUserId(authenticatedUserId);
        }
    }

    private String issueRefreshToken(User user) {
        if (refreshTokenRepository == null || user.getId() == null) {
            return null;
        }
        byte[] randomBytes = new byte[48];
        SECURE_RANDOM.nextBytes(randomBytes);
        String tokenValue = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
        Instant expiresAt = Instant.now().plusMillis(jwtTokenProvider.getRefreshExpirationMs());
        refreshTokenRepository.save(new RefreshToken(tokenValue, user, expiresAt));
        return tokenValue;
    }

    private LoginResponse buildLoginResponse(User user, String accessToken, String refreshToken) {
        LoginResponse response = new LoginResponse(
                accessToken,
                user.getId() != null ? user.getId().toString() : "",
                user.getName(),
                user.getEmail(),
                user.getRole().name(),
                user.getGender()
        );
        response.setRefreshToken(refreshToken);
        response.setPhone(user.getPhone() != null ? user.getPhone() : "");
        response.setDob(user.getDob() != null ? user.getDob().toString() : "");
        // Cờ kiểm tra người dùng đăng nhập có vai trò là Sinh viên (STUDENT) hay không để gán thông tin lớp danh nghĩa
        boolean isStudent = user.getRole() == Role.STUDENT;
        response.setClassGroupId((isStudent && user.getClassGroup() != null && user.getClassGroup().getId() != null) ? user.getClassGroup().getId().toString() : null);
        response.setClassGroupName((isStudent && user.getClassGroup() != null) ? user.getClassGroup().getName() : "");
        Department effectiveDept = user.getDepartment() != null
                ? user.getDepartment()
                : (user.getClassGroup() != null ? user.getClassGroup().getDepartment() : null);
        response.setDepartmentId((effectiveDept != null && effectiveDept.getId() != null)
                ? effectiveDept.getId().toString() : null);
        response.setDepartmentCode(effectiveDept != null ? effectiveDept.getCode() : "");
        response.setDepartmentName(effectiveDept != null ? effectiveDept.getName() : "");
        response.setStudentCode(user.getStudentCode());
        response.setStatus(user.getStatus() != null ? user.getStatus() : true);
        return response;
    }

    /**
     * Đăng ký và tạo mới một tài khoản người dùng vào hệ thống.
     * Cách hoạt động: Kiểm tra email đã tồn tại trong cơ sở dữ liệu hay chưa (nếu trùng sẽ ném IllegalArgumentException),
     * sau đó băm mật khẩu bằng PasswordEncoder, khởi tạo đối tượng User với vai trò tương ứng và lưu xuống DB.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public User register(String name, String email, String password, Role role) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }

        // Thực thể người dùng mới được khởi tạo với mật khẩu đã mã hóa an toàn trước khi lưu vào cơ sở dữ liệu
        User user = new User(name, email, passwordEncoder.encode(password), role);
        return userRepository.save(user);
    }
}
