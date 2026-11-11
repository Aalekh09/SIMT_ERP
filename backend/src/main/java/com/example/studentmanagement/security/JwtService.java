package com.example.studentmanagement.security;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.example.studentmanagement.model.UserRole;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {
    private final SecretKey key;
    private final long expirationSeconds;

    public JwtService(
            @Value("${app.jwt.secret:development-only-jwt-secret-change-before-production-2026}") String secret,
            @Value("${app.jwt.expiration-seconds:28800}") long expirationSeconds) {
        if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("app.jwt.secret must contain at least 32 bytes");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationSeconds = expirationSeconds;
    }

    public String generate(AuthenticatedUser user) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(user.username())
                .claim("role", user.role().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(expirationSeconds)))
                .signWith(key);
        if (user.studentId() != null) {
            builder.claim("studentId", user.studentId());
        }
        if (user.teacherId() != null) {
            builder.claim("teacherId", user.teacherId());
        }
        return builder.compact();
    }

    public AuthenticatedUser parse(String token) {
        Claims claims = Jwts.parser().verifyWith(key).build()
                .parseSignedClaims(token).getPayload();
        UserRole role = UserRole.valueOf(claims.get("role", String.class));
        Number studentId = claims.get("studentId", Number.class);
        Number teacherId = claims.get("teacherId", Number.class);
        return new AuthenticatedUser(claims.getSubject(), role,
                studentId == null ? null : studentId.longValue(),
                teacherId == null ? null : teacherId.longValue());
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    public TokenMetadata metadata(String token) {
        Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        return new TokenMetadata(claims.getIssuedAt().toInstant(), claims.getExpiration().toInstant());
    }

    public record TokenMetadata(Instant issuedAt, Instant expiresAt) {}
}
