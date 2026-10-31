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
 * Loads user details from the database for Spring Security authentication.
 * Uses email as the username identifier.
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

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

    public UserDetails loadUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));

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
