package com.example.attendance.ai.security;

import com.example.attendance.common.security.JwtTokenVerifier;
import com.example.attendance.common.security.JwtUserPrincipal;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Optional;

/**
 * Defense-in-depth stateless JWT filter verifying tokens independently of API Gateway.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtTokenVerifier jwtTokenVerifier;

    public JwtAuthFilter(JwtTokenVerifier jwtTokenVerifier) {
        this.jwtTokenVerifier = jwtTokenVerifier;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String token = JwtTokenVerifier.extractBearerToken(request.getHeader(HttpHeaders.AUTHORIZATION));
        Optional<JwtUserPrincipal> principalOpt = jwtTokenVerifier.parse(token);

        if (principalOpt.isPresent()) {
            JwtUserPrincipal principal = principalOpt.get();
            String role = principal.role() != null && !principal.role().isBlank() ? principal.role() : "STUDENT";
            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    principal.userId(),
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_" + role)));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        filterChain.doFilter(request, response);
    }
}
