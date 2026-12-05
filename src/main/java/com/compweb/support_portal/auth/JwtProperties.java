package com.compweb.support_portal.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * secret: at least 32 characters (HS256 needs a 256-bit key). Comes from JWT_SECRET, never from Git.
 * expiry: how long a login lasts, e.g. 1h.
 */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, Duration expiry) {
}
