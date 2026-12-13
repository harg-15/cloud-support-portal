package com.compweb.support_portal.team.dto;

/**
 * Sent once, to the admin who created the account or reset the password, to pass on in person
 * or another safe way. It's never stored or shown again; only its hash is kept.
 */
public record TemporaryPasswordResponse(TeamMemberResponse member, String temporaryPassword) {
}
