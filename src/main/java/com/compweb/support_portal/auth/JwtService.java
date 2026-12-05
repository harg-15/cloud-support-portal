package com.compweb.support_portal.auth;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

@Service
public class JwtService {

    private final SecretKey key;
    private final Duration expiry;
    private final Clock clock;

    public JwtService(JwtProperties properties, Clock clock) {
        if (!StringUtils.hasText(properties.secret())) {
            throw new IllegalStateException("JWT_SECRET is not set");
        }
        byte[] secret = properties.secret().getBytes(StandardCharsets.UTF_8);
        if (secret.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 characters");
        }
        this.key = Keys.hmacShaKeyFor(secret);
        this.expiry = properties.expiry();
        this.clock = clock;
    }

    public Duration getExpiry() {
        return expiry;
    }

    public String createToken(AdminUser user) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(user.getEmail())
                .claim("role", user.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiry)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * The email inside a token, if the token was signed by us and hasn't expired.
     * Any other token (tampered, expired, unsigned, garbage) gives empty.
     */
    public Optional<String> readEmail(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            return Optional.ofNullable(claims.getSubject()).filter(StringUtils::hasText);
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
