package com.idleitems.school.config;

import com.idleitems.school.util.CookieUtil;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

@Slf4j
@Configuration
public class CookieSecureConfig {

    @Value("${cookie.secure:false}")
    private boolean secure;

    @PostConstruct
    public void init() {
        CookieUtil.setSecure(secure);
        log.info("Cookie Secure 标志已设置为: {}", secure);
    }
}
