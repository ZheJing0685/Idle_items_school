package com.idleitems.school.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SignatureException;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.Key;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
public class JwtUtil {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.expiration}")
    private long expiration;

    @Value("${jwt.refresh-expiration:604800000}")
    private long refreshExpiration;

    @Value("${jwt.remember-me-expiration:2592000000}")
    private long rememberMeExpiration = 2592000000L;

    @Value("${jwt.admin-session-expiration:50400000}")
    private long adminSessionExpiration = 50400000L;

    @PostConstruct
    public void validateSecretKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException(
                "JWT secret key must be at least 256 bits (32 bytes) after Base64 decoding. " +
                "Current key length: " + keyBytes.length + " bytes. " +
                "Please set a valid JWT_SECRET environment variable."
            );
        }
    }

    private javax.crypto.SecretKey getSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(secretKey);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public long getAccessTokenMaxAge() {
        return expiration / 1000; // Convert milliseconds to seconds
    }

    public long getRefreshTokenMaxAge() {
        return refreshExpiration / 1000; // Convert milliseconds to seconds
    }

    public long getRefreshTokenMaxAge(boolean rememberMe) {
        return rememberMe ? rememberMeExpiration / 1000 : getRefreshTokenMaxAge();
    }

    public long getAdminSessionMaxAge() {
        return adminSessionExpiration / 1000;
    }

    public long getTokenMaxAge(String token) {
        return Math.max(0, (getExpirationDate(token).getTime() - System.currentTimeMillis()) / 1000);
    }

    public String generateToken(String subject, Map<String, Object> claims) {
        return generateToken(subject, claims, new Date(System.currentTimeMillis() + expiration));
    }

    public String generateToken(String subject, Map<String, Object> claims, Date sessionExpiresAt) {
        Date now = new Date();
        Date expiryDate = new Date(Math.min(now.getTime() + expiration, sessionExpiresAt.getTime()));

        return Jwts.builder()
                .claims(claims)
                .claim("type", "access")
                .subject(subject)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(getSigningKey())
                .compact();
    }

    public String generateToken(String subject) {
        return generateToken(subject, null);
    }

    public String generateRefreshToken(String subject) {
        return generateRefreshToken(subject, 0L, new Date(System.currentTimeMillis() + refreshExpiration));
    }

    public String generateRefreshToken(String subject, long tokenVersion, Date sessionExpiresAt) {
        Date now = new Date();

        return Jwts.builder()
                .subject(subject)
                .id(UUID.randomUUID().toString())
                .claim("type", "refresh")
                .claim("tv", tokenVersion)
                .issuedAt(now)
                .expiration(sessionExpiresAt)
                .signWith(getSigningKey())
                .compact();
    }

    public Claims parseToken(String token) {
        try {
            return Jwts.parser()
                    .verifyWith(getSigningKey())
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
        } catch (SignatureException e) {
            log.error("无效的JWT签名: {}", e.getMessage());
            throw new JwtException("无效的token");
        } catch (MalformedJwtException e) {
            log.error("无效的JWT令牌: {}", e.getMessage());
            throw new JwtException("无效的token");
        } catch (ExpiredJwtException e) {
            log.error("JWT令牌已过期: {}", e.getMessage());
            throw new JwtException("token已过期");
        } catch (UnsupportedJwtException e) {
            log.error("JWT令牌不受支持: {}", e.getMessage());
            throw new JwtException("无效的token");
        } catch (IllegalArgumentException e) {
            log.error("JWT令牌参数错误: {}", e.getMessage());
            throw new JwtException("无效的token");
        }
    }

    public String getSubject(String token) {
        return parseToken(token).getSubject();
    }

    public boolean validateToken(String token) {
        try {
            return !"refresh".equals(parseToken(token).get("type"));
        } catch (Exception e) {
            return false;
        }
    }

    public boolean validateRefreshToken(String token) {
        try {
            Claims claims = parseToken(token);
            return "refresh".equals(claims.get("type"))
                    || (!claims.containsKey("type") && !claims.containsKey("role"));
        } catch (JwtException | IllegalArgumentException exception) {
            return false;
        }
    }

    public String getTokenFromRequest(HttpServletRequest request) {
        // 1. 优先从 Authorization 头读取
        String bearerToken = request.getHeader("Authorization");
        if (bearerToken != null && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        // 2. 从 HttpOnly Cookie 读取
        if (request.getCookies() != null) {
            for (jakarta.servlet.http.Cookie cookie : request.getCookies()) {
                if ("access_token".equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }

    public Date getExpirationDate(String token) {
        return parseToken(token).getExpiration();
    }

    public boolean isTokenExpired(String token) {
        return getExpirationDate(token).before(new Date());
    }

    public String getUserIdFromToken(String token) {
        return parseToken(token).getSubject();
    }

    public String getUsernameFromToken(String token) {
        return parseToken(token).get("username", String.class);
    }

    public String getRoleFromToken(String token) {
        return parseToken(token).get("role", String.class);
    }

    public long getTokenVersionFromToken(String token) {
        try {
            Long version = parseToken(token).get("tv", Long.class);
            return version != null ? version : 0L;
        } catch (Exception e) {
            return 0L;
        }
    }
}
