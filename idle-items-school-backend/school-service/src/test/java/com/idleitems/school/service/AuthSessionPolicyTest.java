package com.idleitems.school.service;

import com.idleitems.school.common.BusinessException;
import com.idleitems.school.module.auth.dto.LoginRequest;
import com.idleitems.school.module.auth.service.impl.AuthServiceImpl;
import com.idleitems.school.module.user.entity.User;
import com.idleitems.school.module.user.repository.UserRepository;
import com.idleitems.school.security.JwtTokenBlacklistService;
import com.idleitems.school.security.JwtUtil;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthSessionPolicyTest {
    private final byte[] key = new byte[32];
    @Mock
    private UserRepository users;
    @Mock
    private PasswordEncoder passwords;
    @Mock
    private JwtTokenBlacklistService blacklist;
    @Mock
    private RedisTemplate<String, String> redis;
    @Spy
    private JwtUtil jwt = new JwtUtil();
    @InjectMocks
    private AuthServiceImpl auth;
    private User user;

    @BeforeEach
    void setup() {
        ReflectionTestUtils.setField(jwt, "secretKey", Base64.getEncoder().encodeToString(key));
        ReflectionTestUtils.setField(jwt, "expiration", Duration.ofHours(1).toMillis());
        ReflectionTestUtils.setField(jwt, "refreshExpiration", Duration.ofDays(7).toMillis());
        user = new User();
        user.setId(1L);
        user.setUsername("session_test");
        user.setPassword("encoded-test-password");
        user.setRole(User.Role.STUDENT);
        user.setStatus(User.UserStatus.ACTIVE);
    }

    @Test
    void ordinaryLoginLastsSevenDays() {
        assertLoginLifetime(User.Role.STUDENT, Duration.ofDays(7));
    }

    @Test
    void rememberedLoginLastsThirtyDays() throws Exception {
        LoginRequest request = prepareLogin();
        new com.fasterxml.jackson.databind.ObjectMapper().readerForUpdating(request)
                .readValue("{\"rememberMe\":true}");
        assertLifetime(auth.login(request), Duration.ofDays(30));
    }

    @Test
    void adminLoginIsLimitedToFourteenHours() {
        assertLoginLifetime(User.Role.ADMIN, Duration.ofHours(14));
    }

    @Test
    void rememberMeKeepsTheAdminSessionLimit() throws Exception {
        user.setRole(User.Role.ADMIN);
        LoginRequest request = prepareLogin();
        new com.fasterxml.jackson.databind.ObjectMapper().readerForUpdating(request)
                .readValue("{\"rememberMe\":true}");
        assertLifetime(auth.login(request), Duration.ofHours(14));
    }

    @Test
    void adminRefreshDuringTheLastHourKeepsTheOriginalDeadline() {
        user.setRole(User.Role.ADMIN);
        Date deadline = new Date((System.currentTimeMillis() / 1000 + 120) * 1000);
        Date issuedAt = new Date(deadline.getTime() - Duration.ofHours(14).toMillis());
        String original = legacyRefresh(issuedAt, new Date(deadline.getTime() + Duration.ofDays(1).toMillis()));
        when(users.findById(1L)).thenReturn(Optional.of(user));

        Map<String, Object> refreshed = auth.refreshToken(original);
        assertEquals(deadline, jwt.getExpirationDate((String) refreshed.get("refreshToken")));
        assertEquals(deadline, jwt.getExpirationDate((String) refreshed.get("token")));
    }

    @Test
    void legacyAdminRefreshStopsAtFourteenHours() {
        user.setRole(User.Role.ADMIN);
        Date issuedAt = new Date(System.currentTimeMillis() - Duration.ofHours(14).toMillis());
        String original = legacyRefresh(issuedAt, new Date(System.currentTimeMillis() + Duration.ofDays(1).toMillis()));
        when(users.findById(1L)).thenReturn(Optional.of(user));
        assertThrows(BusinessException.class, () -> auth.refreshToken(original));
    }

    @Test
    void refreshPreservesTheOriginalSessionDeadlineAndCapsAccessToken() {
        Date deadline = new Date((System.currentTimeMillis() / 1000 + 120) * 1000);
        String original = legacyRefresh(deadline);
        when(users.findById(1L)).thenReturn(Optional.of(user));
        Map<String, Object> result = auth.refreshToken(original);
        assertEquals(deadline, jwt.getExpirationDate((String) result.get("refreshToken")));
        assertEquals(deadline, jwt.getExpirationDate((String) result.get("token")));
    }

    @Test
    void revokedRefreshTokenCannotRestoreSession() {
        String original = legacyRefresh(new Date(System.currentTimeMillis() + 60000));
        when(blacklist.isBlacklisted(original)).thenReturn(true);
        assertThrows(BusinessException.class, () -> auth.refreshToken(original));
        verify(users, never()).findById(anyLong());
    }

    @Test
    void passwordChangeInvalidationAlsoAppliesToRefreshTokens() {
        String original = legacyRefresh(new Date(System.currentTimeMillis() + 60000));
        when(users.findById(1L)).thenReturn(Optional.of(user));
        when(blacklist.getUserTokenVersion(1L)).thenReturn(2L);
        assertThrows(BusinessException.class, () -> auth.refreshToken(original));
    }

    private void assertLoginLifetime(User.Role role, Duration expected) {
        user.setRole(role);
        assertLifetime(auth.login(prepareLogin()), expected);
    }

    private LoginRequest prepareLogin() {
        when(users.findByUsername("session_test")).thenReturn(Optional.of(user));
        when(passwords.matches(anyString(), anyString())).thenReturn(true);
        LoginRequest request = new LoginRequest();
        request.setUsername("session_test");
        request.setPassword("test-password");
        return request;
    }

    private void assertLifetime(Map<String, Object> result, Duration expected) {
        long remaining = jwt.getExpirationDate((String) result.get("refreshToken")).getTime() - System.currentTimeMillis();
        assertTrue(Math.abs(expected.toMillis() - remaining) < 3000,
                "Refresh lifetime should be " + expected + " but remaining milliseconds were " + remaining);
        long access = jwt.getExpirationDate((String) result.get("token")).getTime() - System.currentTimeMillis();
        assertTrue(access > Duration.ofMinutes(59).toMillis());
        assertTrue(access <= Duration.ofHours(1).toMillis());
    }

    private String legacyRefresh(Date deadline) {
        return legacyRefresh(new Date(), deadline);
    }

    private String legacyRefresh(Date issuedAt, Date deadline) {
        return Jwts.builder().subject("1").issuedAt(issuedAt).expiration(deadline)
                .signWith(Keys.hmacShaKeyFor(key)).compact();
    }
}
