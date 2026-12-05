package com.compweb.support_portal.auth.dto;

/**
 * The shape the Admin App was built against (frontend/admin/src/auth/session.js).
 * expiresIn is in seconds, as in OAuth 2 token responses.
 */
public record LoginResponse(String accessToken, String tokenType, long expiresIn, AdminSummary admin) {

    public record AdminSummary(Long id, String name, String email) {
    }
}
