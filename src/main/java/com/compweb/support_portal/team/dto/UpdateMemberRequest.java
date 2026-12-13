package com.compweb.support_portal.team.dto;

import com.compweb.support_portal.auth.AdminRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Everything an admin can change about a team member. The email is their login, so it stays. */
public record UpdateMemberRequest(
        @NotBlank @Size(max = 100) String name,
        @NotNull AdminRole role,
        boolean active) {

    public UpdateMemberRequest {
        name = name == null ? null : name.trim();
    }
}
