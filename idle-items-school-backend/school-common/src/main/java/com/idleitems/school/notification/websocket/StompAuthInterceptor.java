package com.idleitems.school.notification.websocket;

import com.idleitems.school.security.JwtTokenBlacklistService;
import com.idleitems.school.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

@Slf4j
@Component
@RequiredArgsConstructor
public class StompAuthInterceptor implements ChannelInterceptor {

    private final JwtUtil jwtUtil;
    private final JwtTokenBlacklistService blacklistService;

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";
    private static final String SESSION_TOKEN_KEY = "ws_token";

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            return handleConnect(accessor, message);
        }

        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand()) ||
                StompCommand.SEND.equals(accessor.getCommand())) {
            Principal user = accessor.getUser();
            Map<String, Object> attributes = accessor.getSessionAttributes();
            String token = attributes == null ? null : (String) attributes.get(SESSION_TOKEN_KEY);
            if (user == null || token == null || blacklistService.isBlacklisted(token) || !jwtUtil.validateToken(token)) {
                throw new SecurityException("Token已失效，请重新登录");
            }
            String destination = accessor.getDestination();
            boolean allowed = StompCommand.SUBSCRIBE.equals(accessor.getCommand())
                    ? ("/topic/chat/" + user.getName()).equals(destination)
                        || ("/topic/notifications/" + user.getName()).equals(destination)
                    : "/app/chat/send".equals(destination);
            if (!allowed) throw new SecurityException("无权访问此消息目标");
        }

        // 会话属性随连接保存，关闭一个标签页不会影响同账号的其他连接。
        if (StompCommand.DISCONNECT.equals(accessor.getCommand()) && accessor.getSessionAttributes() != null) {
            accessor.getSessionAttributes().remove(SESSION_TOKEN_KEY);
        }

        return message;
    }

    private Message<?> handleConnect(StompHeaderAccessor accessor, Message<?> message) {
        String token = null;

        // 1. 优先从 Authorization 头读取
        String authHeader = getAuthHeader(accessor);
        if (authHeader != null && authHeader.startsWith(BEARER_PREFIX)) {
            token = authHeader.substring(BEARER_PREFIX.length());
        }

        // 2. 如果 Authorization 头没有，从 WebSocket 会话属性中读取 cookie token
        if (token == null) {
            Map<String, Object> sessionAttributes = accessor.getSessionAttributes();
            if (sessionAttributes != null) {
                token = (String) sessionAttributes.get("access_token");
                if (token != null) {
                    log.debug("从WebSocket会话属性中获取到access_token");
                }
            }
        }

        if (token == null) {
            log.warn("STOMP CONNECT缺少有效的认证信息（Authorization头或Cookie）");
            throw new SecurityException("STOMP连接需要有效的认证信息");
        }

        if (blacklistService.isBlacklisted(token)) {
            log.warn("STOMP CONNECT使用了已失效的Token");
            throw new SecurityException("Token已失效，请重新登录");
        }

        if (!jwtUtil.validateToken(token)) {
            log.warn("STOMP CONNECT使用了无效的Token");
            throw new SecurityException("无效的认证Token");
        }

        String userIdStr = jwtUtil.getUserIdFromToken(token);
        String role = jwtUtil.getRoleFromToken(token);

        List<SimpleGrantedAuthority> authorities = Collections.singletonList(
                new SimpleGrantedAuthority(role != null ? role : "USER")
        );

        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(userIdStr, null, authorities);
        accessor.setUser(authentication);

        Map<String, Object> attributes = accessor.getSessionAttributes();
        if (attributes == null) {
            attributes = new HashMap<>();
            accessor.setSessionAttributes(attributes);
        }
        attributes.put(SESSION_TOKEN_KEY, token);

        log.debug("STOMP WebSocket认证成功，用户ID: {}", userIdStr);
        return message;
    }

    private String getAuthHeader(StompHeaderAccessor accessor) {
        List<String> authValues = accessor.getNativeHeader(AUTHORIZATION_HEADER);
        if (authValues != null && !authValues.isEmpty()) {
            return authValues.get(0);
        }

        return null;
    }
}
