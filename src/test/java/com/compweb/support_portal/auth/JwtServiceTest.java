package com.compweb.support_portal.auth;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceTest {

    private static final String SECRET = "a-test-secret-that-is-long-enough-for-hs256";
    private static final Instant NOW = Instant.parse("2026-12-05T10:00:00Z");

    private static JwtService serviceAt(Instant now) {
        return new JwtService(new JwtProperties(SECRET, Duration.ofHours(8)), Clock.fixed(now, ZoneOffset.UTC));
    }

    private static AdminUser admin() {
        AdminUser user = new AdminUser();
        user.setUsername("admin");
        return user;
    }

    @Test
    void tokenRoundTripsTheUsername() {
        JwtService jwt = serviceAt(NOW);
        JwtService.IssuedToken issued = jwt.createToken(admin());

        assertEquals(NOW.plus(Duration.ofHours(8)), issued.expiresAt());
        assertEquals(Optional.of("admin"), jwt.readUsername(issued.token()));
    }

    @Test
    void expiredTokenIsRejected() {
        String token = serviceAt(NOW).createToken(admin()).token();

        assertTrue(serviceAt(NOW.plus(Duration.ofHours(8)).plusSeconds(1)).readUsername(token).isEmpty());
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() {
        String forged = Jwts.builder()
                .subject("admin")
                .expiration(Date.from(NOW.plus(Duration.ofHours(1))))
                .signWith(Keys.hmacShaKeyFor("some-other-secret-also-32-characters!!".getBytes(StandardCharsets.UTF_8)))
                .compact();

        assertTrue(serviceAt(NOW).readUsername(forged).isEmpty());
    }

    @Test
    void unsignedTokenIsRejected() {
        String unsigned = Jwts.builder()
                .subject("admin")
                .expiration(Date.from(NOW.plus(Duration.ofHours(1))))
                .compact();

        assertTrue(serviceAt(NOW).readUsername(unsigned).isEmpty());
    }

    @Test
    void garbageIsRejected() {
        assertTrue(serviceAt(NOW).readUsername("not.a.token").isEmpty());
        assertTrue(serviceAt(NOW).readUsername("").isEmpty());
    }

    @Test
    void shortOrMissingSecretStopsStartup() {
        Clock clock = Clock.systemUTC();
        assertThrows(IllegalStateException.class,
                () -> new JwtService(new JwtProperties("too-short", Duration.ofHours(8)), clock));
        assertThrows(IllegalStateException.class,
                () -> new JwtService(new JwtProperties("", Duration.ofHours(8)), clock));
    }
}
