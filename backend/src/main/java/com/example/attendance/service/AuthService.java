package com.example.attendance.service;

import com.example.attendance.dto.LoginRequest;
import com.example.attendance.dto.LoginResponse;
import com.example.attendance.entity.Role;
import com.example.attendance.entity.User;
import com.example.attendance.repository.UserRepository;
import com.example.attendance.security.JwtTokenProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        if (Boolean.FALSE.equals(user.getStatus())) {
            throw new org.springframework.security.authentication.DisabledException("Tài khoản đã bị vô hiệu hoá, vui lòng liên hệ phòng giáo vụ để biết thêm thông tin");
        }

        String token = jwtTokenProvider.generateToken(user.getId() != null ? user.getId().toString() : "", user.getEmail(), user.getRole().name());

        LoginResponse response = new LoginResponse(token, user.getId() != null ? user.getId().toString() : "", user.getName(), user.getEmail(), user.getRole().name(), user.getGender());
        response.setPhone(user.getPhone() != null ? user.getPhone() : "");
        response.setDob(user.getDob() != null ? user.getDob().toString() : "");
        boolean isStudent = user.getRole() == Role.STUDENT;
        response.setClassGroupId((isStudent && user.getClassGroup() != null && user.getClassGroup().getId() != null) ? user.getClassGroup().getId().toString() : null);
        response.setClassGroupName((isStudent && user.getClassGroup() != null) ? user.getClassGroup().getName() : "");
        response.setDepartmentName((user.getClassGroup() != null && user.getClassGroup().getDepartment() != null)
                ? user.getClassGroup().getDepartment().getName() : "");
        response.setStudentCode(user.getStudentCode());
        response.setStatus(user.getStatus() != null ? user.getStatus() : true);
        return response;
    }

    public User register(String name, String email, String password, Role role) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }

        User user = new User(name, email, passwordEncoder.encode(password), role);
        return userRepository.save(user);
    }
}
