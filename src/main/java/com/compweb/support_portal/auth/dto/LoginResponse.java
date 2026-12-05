package com.compweb.support_portal.auth.dto;

import java.time.Instant;

public record LoginResponse(String token, Instant expiresAt) {
}
