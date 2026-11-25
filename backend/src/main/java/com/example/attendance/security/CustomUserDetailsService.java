package com.example.attendance.security;

import com.example.attendance.entity.User;
import com.example.attendance.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Dịch vụ tải thông tin chi tiết người dùng từ cơ sở dữ liệu phục vụ cơ chế xác thực của Spring Security.
 * Hỗ trợ tra cứu người dùng theo địa chỉ email khi đăng nhập hoặc theo mã định danh (ID/mã sinh viên) khi xác thực JWT.
 *
 * @author baodang96
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

    // Repository truy vấn thông tin thực thể người dùng từ bảng users trong cơ sở dữ liệu
    private final UserRepository userRepository;

    /**
     * Hàm khởi tạo CustomUserDetailsService và tiêm UserRepository từ Spring IoC Container.
     *
     * @param userRepository Repository quản lý truy vấn thực thể User
     * @author baodang96
     */
    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    /**
     * Tải thông tin xác thực của người dùng dựa trên địa chỉ email (được dùng làm username khi đăng nhập).
     * Truy vấn User theo email trong cơ sở dữ liệu; nếu không tìm thấy sẽ ném UsernameNotFoundException.
     * Kiểm tra trạng thái kích hoạt tài khoản (status) và đóng gói thành đối tượng UserDetails chuẩn của Spring Security
     * với username là chuỗi ID của người dùng kèm quyền hạn tiền tố "ROLE_".
     *
     * @param email Địa chỉ email đăng nhập của người dùng
     * @return Đối tượng UserDetails chứa ID, mật khẩu băm, trạng thái kích hoạt và danh sách quyền của người dùng
     * @throws UsernameNotFoundException Ném ra nếu không tồn tại tài khoản nào khớp với email cung cấp
     * @author baodang96
     */
    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        // Thực thể người dùng tìm thấy từ cơ sở dữ liệu tương ứng với địa chỉ email
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        // Cờ xác định tài khoản có đang hoạt động hay bị vô hiệu hóa (mặc định là true nếu status bằng null)
        boolean enabled = user.getStatus() != null ? user.getStatus() : true;
        return new org.springframework.security.core.userdetails.User(
                user.getId() != null ? user.getId().toString() : "",
                user.getPasswordHash(),
                enabled,
                true,
                true,
                true,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );
    }

    /**
     * Tải thông tin xác thực của người dùng dựa trên khóa chính kiểu số nguyên dài (Long ID).
     * Truy vấn trực tiếp thực thể User theo khóa chính trong cơ sở dữ liệu; nếu không tồn tại thì ném UsernameNotFoundException,
     * sau đó khởi tạo và trả về đối tượng UserDetails mang trạng thái hoạt động và quyền hạn tương ứng.
     *
     * @param id Khóa chính (ID số) của người dùng trong bảng users
     * @return Đối tượng UserDetails phục vụ thiết lập ngữ cảnh xác thực của Spring Security
     * @author baodang96
     */
    public UserDetails loadUserById(Long id) {
        // Thực thể người dùng truy vấn được từ cơ sở dữ liệu theo khóa chính id
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));

        // Cờ xác định tài khoản người dùng còn hiệu lực hoạt động hay không
        boolean enabled = user.getStatus() != null ? user.getStatus() : true;
        return new org.springframework.security.core.userdetails.User(
                user.getId() != null ? user.getId().toString() : "",
                user.getPasswordHash(),
                enabled,
                true,
                true,
                true,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );
    }

    /**
     * Tải thông tin xác thực của người dùng từ chuỗi định danh trích xuất trong JWT token.
     * Cách hoạt động:
     * 1. Kiểm tra chuỗi id không được null hoặc rỗng.
     * 2. Thử ép kiểu chuỗi id sang số Long để gọi hàm loadUserById(Long) chuẩn.
     * 3. Nếu chuỗi không phải là số (NumberFormatException), tự động tra cứu dự phòng lần lượt theo mã sinh viên,
     *    theo email hoặc các bí danh tài khoản mẫu (admin, lec1, lec2, lec3), rồi ánh xạ sang ID thực để nạp UserDetails.
     *
     * @param id Chuỗi định danh người dùng lấy từ trường subject của JWT token
     * @return Đối tượng UserDetails tương ứng với người dùng tìm được
     * @author baodang96
     */
    public UserDetails loadUserById(String id) {
        if (id == null || id.isBlank()) {
            throw new UsernameNotFoundException("Invalid user id: " + id);
        }
        try {
            return loadUserById(Long.parseLong(id.trim()));
        } catch (NumberFormatException e) {
            return userRepository.findByStudentCode(id)
                    .or(() -> userRepository.findByEmail(id))
                    .or(() -> {
                        if (id.contains("admin")) return userRepository.findByEmail("admin@attendance.com");
                        if (id.contains("lec1")) return userRepository.findByEmail("lecturer@attendance.com");
                        if (id.contains("lec2")) return userRepository.findByEmail("lecturer2@attendance.com");
                        if (id.contains("lec3")) return userRepository.findByEmail("lecturer3@attendance.com");
                        return java.util.Optional.empty();
                    })
                    .map(u -> loadUserById(u.getId()))
                    .orElseThrow(() -> new UsernameNotFoundException("Invalid user id: " + id));
        }
    }
}
