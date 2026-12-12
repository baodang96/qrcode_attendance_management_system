package com.example.attendance.service;

import com.example.attendance.dto.LoginRequest;
import com.example.attendance.dto.LoginResponse;
import com.example.attendance.entity.Department;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.security.JwtTokenProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Dịch vụ xử lý xác thực đăng nhập, kiểm tra trạng thái tài khoản, cấp phát JWT token và đăng ký tài khoản người dùng mới.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class AuthService {

    // Repository truy vấn và lưu trữ thông tin người dùng (User) trong cơ sở dữ liệu
    private final UserRepository userRepository;
    // Bộ mã hóa mật khẩu dùng để băm mật khẩu khi đăng ký và đối chiếu mật khẩu khi đăng nhập
    private final PasswordEncoder passwordEncoder;
    // Bộ cung cấp JWT dùng để sinh chuỗi token xác thực phiên đăng nhập cho người dùng
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * Khởi tạo AuthService với các thành phần truy xuất dữ liệu người dùng, mã hóa mật khẩu và tạo JWT token.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    /**
     * Xác thực thông tin đăng nhập của người dùng và tạo phản hồi chứa JWT token cùng hồ sơ cá nhân.
     * Cách hoạt động:
     * 1. Tìm kiếm người dùng theo email trong LoginRequest; ném BadCredentialsException nếu email không tồn tại hoặc mật khẩu không khớp với bản băm.
     * 2. Kiểm tra trạng thái hoạt động của tài khoản; nếu bị khóa (status = false) sẽ ném DisabledException.
     * 3. Sinh chuỗi JWT token chứa ID, email và vai trò (Role) của người dùng.
     * 4. Đóng gói thông tin cá nhân, lớp danh nghĩa, khoa quản lý, mã số sinh viên và trạng thái vào đối tượng LoginResponse để trả về.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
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

        // Chuỗi JWT token xác thực được khởi tạo từ ID, email và tên vai trò của người dùng
        String token = jwtTokenProvider.generateToken(user.getId() != null ? user.getId().toString() : "", user.getEmail(), user.getRole().name());

        // Đối tượng phản hồi đăng nhập chứa token và các thông tin hồ sơ chi tiết của người dùng
        LoginResponse response = new LoginResponse(token, user.getId() != null ? user.getId().toString() : "", user.getName(), user.getEmail(), user.getRole().name(), user.getGender());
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
