package com.compweb.support_portal.auth;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * The logged-in team member, as controllers see it ({@code @AuthenticationPrincipal}).
 * Someone who still has to replace a temporary password gets no role at all, so every
 * endpoint except their own account answers 403 until they do.
 */
public record AdminPrincipal(
        Long id,
        String name,
        String email,
        String passwordHash,
        AdminRole role,
        boolean active,
        boolean mustChangePassword,
        Instant passwordChangedAt) implements UserDetails {

    public static AdminPrincipal of(AdminUser user) {
        return new AdminPrincipal(user.getId(), user.getName(), user.getEmail(), user.getPasswordHash(),
                user.getRole(), user.isActive(), user.isMustChangePassword(), user.getPasswordChangedAt());
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return mustChangePassword ? List.of() : List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }
}
