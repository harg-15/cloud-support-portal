package com.compweb.support_portal.team.dto;

import com.compweb.support_portal.auth.AdminRole;
import com.compweb.support_portal.auth.AdminUser;
import java.time.Instant;

/** A team member as the Team page and the account page show them. Never includes the password hash. */
public record TeamMemberResponse(
        Long id,
        String name,
        String email,
        AdminRole role,
        boolean active,
        boolean mustChangePassword,
        Instant lastLoginAt,
        Instant createdAt) {

    public static TeamMemberResponse of(AdminUser user) {
        return new TeamMemberResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(),
                user.isActive(), user.isMustChangePassword(), user.getLastLoginAt(), user.getCreatedAt());
    }
}
