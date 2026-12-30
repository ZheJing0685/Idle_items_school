package com.idleitems.school.config;

import com.idleitems.school.security.filter.RateLimitFilter;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.PropertiesPropertySource;
import org.springframework.core.env.PropertySourcesPropertyResolver;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class RateLimitConfigurationTest {

    @Mock
    private RedisTemplate<String, Object> redisTemplate;

    @Mock
    private FilterChain chain;

    private MutablePropertySources sources;
    private DefaultRedisScript<Long> script;
    private RateLimitFilter filter;

    @BeforeEach
    void setUp() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application-common.yml"));
        sources = new MutablePropertySources();
        sources.addLast(new PropertiesPropertySource("common", yaml.getObject()));
        script = new RedisConfig().rateLimitScript();
        filter = configuredFilter();

        // Model Redis counters within one fixed window; requests share their real filter keys.
        Map<String, Long> counters = new HashMap<>();
        lenient().when(redisTemplate.execute(eq(script), anyList(), anyInt(), anyInt()))
                .thenAnswer(invocation -> {
                    List<String> keys = invocation.getArgument(1);
                    String key = keys.get(0);
                    int limit = invocation.getArgument(2);
                    long current = counters.getOrDefault(key, 0L);
                    if (current >= limit) {
                        return 0L;
                    }
                    counters.put(key, current + 1);
                    return current + 1;
                });
    }

    @Test
    void ordinaryPageRequestsDoNotExhaustTheMinuteQuota() throws Exception {
        String[] paths = {"/api/categories", "/api/items", "/api/items/hot",
                "/api/config", "/api/notifications/unread-count"};
        for (int i = 0; i < 100; i++) {
            assertEquals(200, request("GET", paths[i % paths.length]).getStatus(),
                    "Normal browsing was rate limited at request " + (i + 1));
        }
        verify(chain, times(100)).doFilter(
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void corsPreflightDoesNotConsumeTheApiQuota() throws Exception {
        for (int i = 0; i < 100; i++) {
            assertEquals(200, request("OPTIONS", "/api/categories").getStatus());
        }
        verifyNoInteractions(redisTemplate);
        verify(chain, times(100)).doFilter(
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    @ParameterizedTest
    @CsvSource({"GET,/api/categories,600", "POST,/api/auth/login,10",
            "POST,/api/auth/refresh,60"})
    void eachRequestGroupAllowsItsQuotaThenReturns429(String method, String path, int limit)
            throws Exception {
        for (int i = 0; i < limit; i++) {
            assertEquals(200, request(method, path).getStatus(),
                    "Rate limited before the configured quota at request " + (i + 1));
        }
        MockHttpServletResponse rejected = request(method, path);
        assertEquals(429, rejected.getStatus());
        assertTrue(rejected.getContentAsString().contains("请求过于频繁，请稍后再试"));
        verify(chain, times(limit)).doFilter(
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void apiQuotaIsSharedAcrossEndpointsButIndependentOfAuthAndOtherIps() throws Exception {
        for (int i = 0; i < 600; i++) {
            assertEquals(200, request("GET", "/api/items").getStatus());
        }
        assertEquals(429, request("GET", "/api/categories").getStatus());
        assertEquals(200, request("POST", "/api/auth/login").getStatus());
        assertEquals(200, request("POST", "/api/auth/refresh").getStatus());
        assertEquals(200, request("GET", "/api/categories", "192.0.2.11").getStatus());
    }

    @Test
    void environmentOverridesConfigureTheLimitAndWindow() throws Exception {
        sources.addFirst(new MapPropertySource("environment", Map.of(
                "RATE_LIMIT_DEFAULT_LIMIT", "3", "RATE_LIMIT_DEFAULT_WINDOW", "15")));
        filter = configuredFilter();
        for (int i = 0; i < 3; i++) {
            assertEquals(200, request("GET", "/api/categories").getStatus());
        }
        assertEquals(429, request("GET", "/api/categories").getStatus());
        verify(redisTemplate, times(4)).execute(eq(script),
                eq(List.of("rate_limit:api:192.0.2.10")), eq(3), eq(15));
    }

    private RateLimitFilter configuredFilter() {
        PropertySourcesPropertyResolver properties = new PropertySourcesPropertyResolver(sources);
        return new RateLimitFilter(redisTemplate, script,
                properties.getRequiredProperty("rate-limit.default-limit", Integer.class),
                properties.getRequiredProperty("rate-limit.default-window", Integer.class),
                properties.getRequiredProperty("rate-limit.login-limit", Integer.class),
                properties.getRequiredProperty("rate-limit.login-window", Integer.class),
                properties.getRequiredProperty("rate-limit.auth-limit", Integer.class));
    }

    private MockHttpServletResponse request(String method, String path) throws Exception {
        return request(method, path, "192.0.2.10");
    }

    private MockHttpServletResponse request(String method, String path, String ip) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setRemoteAddr(ip);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, chain);
        return response;
    }
}
