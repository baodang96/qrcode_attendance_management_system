package com.example.attendance.messaging.security;

import com.example.attendance.common.security.JwtTokenVerifier;
import com.example.attendance.common.security.JwtUserPrincipal;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private static final Logger log = LoggerFactory.getLogger(WebSocketAuthInterceptor.class);

    private final JwtTokenVerifier jwtTokenVerifier;

    public WebSocketAuthInterceptor(JwtTokenVerifier jwtTokenVerifier) {
        this.jwtTokenVerifier = jwtTokenVerifier;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            String token = accessor.getFirstNativeHeader("Authorization");
            if (!StringUtils.hasText(token)) {
                token = accessor.getFirstNativeHeader("token");
            }
            if (StringUtils.hasText(token) && token.startsWith("Bearer ")) {
                token = token.substring(7);
            }
            Optional<JwtUserPrincipal> principalOpt = jwtTokenVerifier.parse(token);
            if (principalOpt.isPresent()) {
                JwtUserPrincipal p = principalOpt.get();
                String role = p.role() != null && !p.role().isBlank() ? p.role() : "STUDENT";
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                        p.userId(), null, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
                accessor.setUser(auth);
                log.info("WebSocket authenticated in messaging-service: userId={}", p.userId());
            } else {
                log.warn("WebSocket CONNECT attempted without valid JWT");
            }
        }
        return message;
    }
}
