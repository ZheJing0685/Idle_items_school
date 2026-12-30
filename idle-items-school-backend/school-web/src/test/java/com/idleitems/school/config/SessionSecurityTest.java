package com.idleitems.school.config;

import com.idleitems.school.security.JwtTokenBlacklistService;
import com.idleitems.school.security.JwtUtil;
import com.idleitems.school.security.filter.XssFilter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SessionSecurityTest.ProbeController.class)
@Import({SecurityConfig.class, XssFilter.class, SessionSecurityTest.ProbeController.class})
class SessionSecurityTest {
    @Autowired
    private MockMvc mockMvc;
    @MockitoBean
    private JwtUtil jwtUtil;
    @MockitoBean
    private JwtTokenBlacklistService blacklistService;
    @MockitoBean
    private RedisTemplate<String, Object> redisTemplate;
    @MockitoBean
    private DefaultRedisScript<Long> rateLimitScript;

    @Test
    void missingAccessCookieReturnsAuthenticationRequired() throws Exception {
        for (String path : new String[]{"/api/favorites", "/api/orders", "/api/admin/users",
                "/api/categories/feedback/my", "/api/categories/feedback/1/images/0"}) {
            mockMvc.perform(get(path))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value(401));
        }
    }

    @Test
    void authenticatedStudentStillNeedsAdminAuthority() throws Exception {
        authenticate("STUDENT");
        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
    }

    @Test
    void authenticatedUserCanReadProtectedResource() throws Exception {
        authenticate("STUDENT");
        mockMvc.perform(get("/api/favorites")).andExpect(status().isOk());
    }

    private void authenticate(String role) {
        when(jwtUtil.getTokenFromRequest(any())).thenReturn("test-access");
        when(jwtUtil.validateToken("test-access")).thenReturn(true);
        when(jwtUtil.getUserIdFromToken("test-access")).thenReturn("1");
        when(jwtUtil.getRoleFromToken("test-access")).thenReturn(role);
    }

    @RestController
    static class ProbeController {
        @GetMapping({"/api/favorites", "/api/orders", "/api/admin/users"})
        Map<String, Integer> resource() {
            return Map.of("code", 200);
        }
    }
}
