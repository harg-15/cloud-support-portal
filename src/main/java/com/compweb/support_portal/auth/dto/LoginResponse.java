package com.compweb.support_portal.auth.dto;

import com.compweb.support_portal.auth.AdminRole;

/**
 * The shape the Admin App was built against (frontend/admin/src/auth/session.js).
 * expiresIn is in seconds, as in OAuth 2 token responses.
 */
public record LoginResponse(String accessToken, String tokenType, long expiresIn, AdminSummary admin) {

    /**
     * @param mustChangePassword the account has a temporary password; the Admin App sends the
     *                           person to choose their own before anything else
     */
    public record AdminSummary(Long id, String name, String email, AdminRole role, boolean mustChangePassword) {
    }
}
